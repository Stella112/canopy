//! Canopy Pools — a non-custodial pooled USDC vault that buys Cover by share-weighted vote (T2).
//!
//! - Members deposit test-USDC and receive shares; `pool.usdc` is tracked internally (donation-proof).
//! - A member proposes a YES purchase on a pm-AMM market; members vote with their shares; once
//!   YES-weight > threshold, anyone executes the purchase via CPI (mint_pair + swap NO→YES), signed
//!   by the pool's system-owned `vault_auth` PDA (pattern proven in S4).
//! - After the market settles, anyone triggers `claim`: winnings return to the vault, pool goes Idle,
//!   members withdraw pro-rata.
//! - There is NO admin instruction. Nobody, including the creator, can move member funds except by
//!   the rules above. Deposits/withdrawals are frozen while a proposal is open or a position is held.
//!
//! Not audited. Devnet only.
#![allow(unexpected_cfgs)]

use anchor_lang::prelude::*;
use anchor_lang::solana_program::{instruction::{AccountMeta, Instruction}, program::invoke_signed};
use anchor_lang::system_program;

pub mod math;
use math::{MathError, PoolState};

declare_id!("HFA2b2KFk9ys4x6G7GYzbprLtJ9mNvLQE8DksGGTzbY4");

declare_program!(pm_amm);
use pm_amm::accounts::Market as PmMarket;
use pm_amm::program::PmAmm;
use pm_amm::types::YesNoDirection;

pub const POOL_SEED: &[u8] = b"pool";
pub const MEMBER_SEED: &[u8] = b"member";
pub const VAULT_AUTH_SEED: &[u8] = b"vault_auth";
/// SPL Token program (verified: @solana/spl-token TOKEN_PROGRAM_ID, docs/spikes T2 notes).
pub const TOKEN_PROGRAM: Pubkey = pubkey!("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
/// Lamports given to vault_auth so it is a rent-exempt system account (0-byte rent minimum is 890_880).
pub const VAULT_AUTH_LAMPORTS: u64 = 1_000_000;

#[program]
pub mod canopy_pool {
    use super::*;

    pub fn create_pool(ctx: Context<CreatePool>, pool_id: u64, name: String, threshold_bps: u16) -> Result<()> {
        require!(name.len() <= 32, PoolError::NameTooLong);
        require!((1..10_000).contains(&threshold_bps), PoolError::BadThreshold);
        let vault = read_token_account(&ctx.accounts.vault_usdc)?;
        require_keys_eq!(vault.mint, ctx.accounts.collateral_mint.key(), PoolError::WrongMint);
        require_keys_eq!(vault.owner, ctx.accounts.vault_auth.key(), PoolError::WrongVaultOwner);

        if ctx.accounts.vault_auth.lamports() < VAULT_AUTH_LAMPORTS {
            system_program::transfer(
                CpiContext::new(ctx.accounts.system_program.key(), system_program::Transfer {
                    from: ctx.accounts.creator.to_account_info(),
                    to: ctx.accounts.vault_auth.to_account_info(),
                }),
                VAULT_AUTH_LAMPORTS,
            )?;
        }
        let p = &mut ctx.accounts.pool;
        p.creator = ctx.accounts.creator.key();
        p.pool_id = pool_id;
        p.collateral_mint = ctx.accounts.collateral_mint.key();
        p.vault_usdc = ctx.accounts.vault_usdc.key();
        p.name = name;
        p.threshold_bps = threshold_bps;
        p.state = PoolState::Idle as u8;
        p.bump = ctx.bumps.pool;
        p.auth_bump = ctx.bumps.vault_auth;
        msg!("POOL created: {} threshold_bps={}", p.key(), threshold_bps);
        Ok(())
    }

    pub fn join(ctx: Context<Join>) -> Result<()> {
        let m = &mut ctx.accounts.member;
        m.pool = ctx.accounts.pool.key();
        m.wallet = ctx.accounts.wallet.key();
        m.bump = ctx.bumps.member;
        ctx.accounts.pool.member_count = ctx.accounts.pool.member_count.checked_add(1).ok_or(PoolError::Overflow)?;
        Ok(())
    }

    pub fn deposit(ctx: Context<MemberMoney>, amount: u64) -> Result<()> {
        let p = &ctx.accounts.pool;
        math::can_deposit(state_of(p)?, p.total_shares, p.usdc).map_err(PoolError::from)?;
        let shares = math::shares_for_deposit(amount, p.total_shares, p.usdc).map_err(PoolError::from)?;
        let src = read_token_account(&ctx.accounts.member_usdc)?;
        require_keys_eq!(src.owner, ctx.accounts.wallet.key(), PoolError::WrongTokenOwner);
        token_transfer(&ctx.accounts.member_usdc, &ctx.accounts.vault_usdc, &ctx.accounts.wallet.to_account_info(), &ctx.accounts.token_program, amount, &[])?;
        let p = &mut ctx.accounts.pool;
        p.usdc = p.usdc.checked_add(amount).ok_or(PoolError::Overflow)?;
        p.total_shares = p.total_shares.checked_add(shares).ok_or(PoolError::Overflow)?;
        let m = &mut ctx.accounts.member;
        m.shares = m.shares.checked_add(shares).ok_or(PoolError::Overflow)?;
        msg!("POOL deposit: {} usdc → {} shares (total {} shares / {} usdc)", amount, shares, p.total_shares, p.usdc);
        Ok(())
    }

    pub fn withdraw(ctx: Context<MemberMoney>, shares: u64) -> Result<()> {
        let p = &ctx.accounts.pool;
        math::can_withdraw(state_of(p)?).map_err(PoolError::from)?;
        require!(shares <= ctx.accounts.member.shares, PoolError::InsufficientShares);
        let amount = math::usdc_for_shares(shares, p.total_shares, p.usdc).map_err(PoolError::from)?;
        let dst = read_token_account(&ctx.accounts.member_usdc)?;
        require_keys_eq!(dst.owner, ctx.accounts.wallet.key(), PoolError::WrongTokenOwner);
        let pool_key = p.key();
        let seeds: &[&[u8]] = &[VAULT_AUTH_SEED, pool_key.as_ref(), &[p.auth_bump]];
        if amount > 0 {
            token_transfer(&ctx.accounts.vault_usdc, &ctx.accounts.member_usdc, &ctx.accounts.vault_auth.to_account_info(), &ctx.accounts.token_program, amount, &[seeds])?;
        }
        let p = &mut ctx.accounts.pool;
        p.usdc -= amount;
        p.total_shares -= shares;
        ctx.accounts.member.shares -= shares;
        msg!("POOL withdraw: {} shares → {} usdc (total {} shares / {} usdc)", shares, amount, p.total_shares, p.usdc);
        Ok(())
    }

    /// Propose buying YES with `amount` of pool USDC on `market`. The proposer's shares count as a YES vote.
    pub fn propose(ctx: Context<Propose>, amount: u64, min_out: u64) -> Result<()> {
        let p = &mut ctx.accounts.pool;
        require!(state_of(p)? == PoolState::Idle, PoolError::NotIdle);
        require!(ctx.accounts.member.shares > 0, PoolError::NotAMember);
        require!(amount > 0 && amount <= p.usdc, PoolError::BadAmount);
        require_keys_eq!(ctx.accounts.market.collateral_mint, p.collateral_mint, PoolError::WrongMint);
        require!(!ctx.accounts.market.resolved, PoolError::MarketResolved);
        p.proposal_id = p.proposal_id.checked_add(1).ok_or(PoolError::Overflow)?;
        p.state = PoolState::Proposed as u8;
        p.proposer = ctx.accounts.wallet.key();
        p.prop_market = ctx.accounts.market.key();
        p.prop_amount = amount;
        p.prop_min_out = min_out;
        p.prop_yes_shares = ctx.accounts.member.shares;
        ctx.accounts.member.last_voted = p.proposal_id;
        msg!("POOL proposal #{}: buy YES {} usdc on {} (min_out {}), yes {}/{}", p.proposal_id, amount, p.prop_market, min_out, p.prop_yes_shares, p.total_shares);
        Ok(())
    }

    pub fn vote(ctx: Context<Vote>) -> Result<()> {
        let p = &mut ctx.accounts.pool;
        let m = &mut ctx.accounts.member;
        require!(math::can_vote(state_of(p)?, p.proposal_id, m.last_voted, m.shares), PoolError::CannotVote);
        p.prop_yes_shares = p.prop_yes_shares.checked_add(m.shares).ok_or(PoolError::Overflow)?;
        m.last_voted = p.proposal_id;
        msg!("POOL vote on #{}: +{} → yes {}/{}", p.proposal_id, m.shares, p.prop_yes_shares, p.total_shares);
        Ok(())
    }

    /// The proposer can withdraw a proposal that has not executed.
    pub fn cancel(ctx: Context<Cancel>) -> Result<()> {
        let p = &mut ctx.accounts.pool;
        require!(state_of(p)? == PoolState::Proposed, PoolError::NoProposal);
        require_keys_eq!(p.proposer, ctx.accounts.wallet.key(), PoolError::NotProposer);
        p.state = PoolState::Idle as u8;
        msg!("POOL proposal #{} cancelled", p.proposal_id);
        Ok(())
    }

    /// Permissionless once the vote passes: the vault buys YES via CPI, signed by vault_auth.
    pub fn execute(ctx: Context<Trade>) -> Result<()> {
        let p = &ctx.accounts.pool;
        require!(state_of(p)? == PoolState::Proposed, PoolError::NoProposal);
        require!(math::threshold_met(p.prop_yes_shares, p.total_shares, p.threshold_bps), PoolError::ThresholdNotMet);
        require_keys_eq!(ctx.accounts.market.key(), p.prop_market, PoolError::WrongMarket);
        check_vault_accounts(&ctx.accounts)?;
        let (amount, min_out) = (p.prop_amount, p.prop_min_out);
        let pool_key = p.key();
        let signer: &[&[&[u8]]] = &[&[VAULT_AUTH_SEED, pool_key.as_ref(), &[p.auth_bump]]];
        let a = &ctx.accounts;
        pm_amm::cpi::mint_pair(
            CpiContext::new_with_signer(a.pm_amm_program.key(), pm_amm::cpi::accounts::MintPair {
                signer: a.vault_auth.to_account_info(), market: a.market.to_account_info(),
                collateral_mint: a.collateral_mint.to_account_info(), yes_mint: a.yes_mint.to_account_info(),
                no_mint: a.no_mint.to_account_info(), vault: a.pm_vault.to_account_info(),
                user_collateral: a.vault_usdc.to_account_info(), user_yes: a.vault_yes.to_account_info(),
                user_no: a.vault_no.to_account_info(), token_program: a.token_program.to_account_info(),
            }, signer),
            amount,
        )?;
        pm_amm::cpi::swap_yes_no(
            CpiContext::new_with_signer(a.pm_amm_program.key(), pm_amm::cpi::accounts::SwapYesNo {
                signer: a.vault_auth.to_account_info(), market: a.market.to_account_info(),
                yes_mint: a.yes_mint.to_account_info(), no_mint: a.no_mint.to_account_info(),
                pool_yes: a.pool_yes.to_account_info(), pool_no: a.pool_no.to_account_info(),
                user_yes: a.vault_yes.to_account_info(), user_no: a.vault_no.to_account_info(),
                token_program: a.token_program.to_account_info(),
            }, signer),
            YesNoDirection::NoToYes,
            amount,
            min_out,
        )?;
        let p = &mut ctx.accounts.pool;
        p.usdc -= amount;
        p.state = PoolState::Holding as u8;
        p.position_market = p.prop_market;
        msg!("POOL executed #{}: bought YES with {} usdc on {}", p.proposal_id, amount, p.position_market);
        Ok(())
    }

    /// Permissionless after the market settles: claim winnings back into the vault; pool returns to Idle.
    pub fn claim(ctx: Context<Trade>) -> Result<()> {
        let p = &ctx.accounts.pool;
        require!(state_of(p)? == PoolState::Holding, PoolError::NotHolding);
        require_keys_eq!(ctx.accounts.market.key(), p.position_market, PoolError::WrongMarket);
        check_vault_accounts(&ctx.accounts)?;
        let mk = PmMarket::try_deserialize(&mut &ctx.accounts.market.try_borrow_data()?[..])?;
        require!(mk.resolved, PoolError::MarketNotResolved);
        let before = read_token_account(&ctx.accounts.vault_usdc)?.amount;
        let pool_key = p.key();
        let signer: &[&[&[u8]]] = &[&[VAULT_AUTH_SEED, pool_key.as_ref(), &[p.auth_bump]]];
        let a = &ctx.accounts;
        pm_amm::cpi::claim_winnings(
            CpiContext::new_with_signer(a.pm_amm_program.key(), pm_amm::cpi::accounts::ClaimWinnings {
                signer: a.vault_auth.to_account_info(), market: a.market.to_account_info(),
                collateral_mint: a.collateral_mint.to_account_info(), yes_mint: a.yes_mint.to_account_info(),
                no_mint: a.no_mint.to_account_info(), vault: a.pm_vault.to_account_info(),
                user_yes: a.vault_yes.to_account_info(), user_no: a.vault_no.to_account_info(),
                user_collateral: a.vault_usdc.to_account_info(), token_program: a.token_program.to_account_info(),
            }, signer),
            0,
        )?;
        let after = read_token_account(&ctx.accounts.vault_usdc)?.amount;
        let won = after.saturating_sub(before);
        let p = &mut ctx.accounts.pool;
        p.usdc = p.usdc.checked_add(won).ok_or(PoolError::Overflow)?;
        p.state = PoolState::Idle as u8;
        p.position_market = Pubkey::default();
        msg!("POOL claimed: +{} usdc → pool {} usdc / {} shares", won, p.usdc, p.total_shares);
        Ok(())
    }
}

// ---------- helpers ----------

fn state_of(p: &Pool) -> Result<PoolState> {
    PoolState::from_u8(p.state).ok_or_else(|| error!(PoolError::BadState))
}

struct TokenAcc {
    mint: Pubkey,
    owner: Pubkey,
    amount: u64,
}

/// SPL token account layout: mint @0, owner @32, amount @64 (verified against @solana/spl-token AccountLayout).
fn read_token_account(ai: &AccountInfo) -> Result<TokenAcc> {
    require_keys_eq!(*ai.owner, TOKEN_PROGRAM, PoolError::NotATokenAccount);
    let d = ai.try_borrow_data()?;
    require!(d.len() >= 72, PoolError::NotATokenAccount);
    Ok(TokenAcc {
        mint: Pubkey::try_from(&d[0..32]).unwrap(),
        owner: Pubkey::try_from(&d[32..64]).unwrap(),
        amount: u64::from_le_bytes(d[64..72].try_into().unwrap()),
    })
}

/// SPL Token `Transfer` (instruction index 3, amount u64 LE; accounts: source w, dest w, authority s).
fn token_transfer<'info>(
    from: &AccountInfo<'info>, to: &AccountInfo<'info>, authority: &AccountInfo<'info>, token_program: &AccountInfo<'info>,
    amount: u64, signer_seeds: &[&[&[u8]]],
) -> Result<()> {
    require_keys_eq!(token_program.key(), TOKEN_PROGRAM, PoolError::NotATokenAccount);
    let mut data = vec![3u8];
    data.extend_from_slice(&amount.to_le_bytes());
    let ix = Instruction {
        program_id: TOKEN_PROGRAM,
        accounts: vec![AccountMeta::new(from.key(), false), AccountMeta::new(to.key(), false), AccountMeta::new_readonly(authority.key(), true)],
        data,
    };
    invoke_signed(&ix, &[from.clone(), to.clone(), authority.clone(), token_program.clone()], signer_seeds)?;
    Ok(())
}

fn check_vault_accounts(a: &Trade) -> Result<()> {
    require_keys_eq!(a.vault_usdc.key(), a.pool.vault_usdc, PoolError::WrongVault);
    for acc in [&a.vault_yes, &a.vault_no] {
        let t = read_token_account(acc)?;
        require_keys_eq!(t.owner, a.vault_auth.key(), PoolError::WrongVaultOwner);
    }
    Ok(())
}

// ---------- accounts ----------

#[account]
#[derive(InitSpace)]
pub struct Pool {
    pub creator: Pubkey,
    pub pool_id: u64,
    pub collateral_mint: Pubkey,
    pub vault_usdc: Pubkey,
    #[max_len(32)]
    pub name: String,
    pub threshold_bps: u16,
    pub state: u8,
    pub total_shares: u64,
    pub usdc: u64,
    pub member_count: u32,
    pub proposal_id: u64,
    pub proposer: Pubkey,
    pub prop_market: Pubkey,
    pub prop_amount: u64,
    pub prop_min_out: u64,
    pub prop_yes_shares: u64,
    pub position_market: Pubkey,
    pub bump: u8,
    pub auth_bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Member {
    pub pool: Pubkey,
    pub wallet: Pubkey,
    pub shares: u64,
    pub last_voted: u64,
    pub bump: u8,
}

#[derive(Accounts)]
#[instruction(pool_id: u64)]
pub struct CreatePool<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    #[account(init, payer = creator, space = 8 + Pool::INIT_SPACE,
        seeds = [POOL_SEED, creator.key().as_ref(), &pool_id.to_le_bytes()], bump)]
    pub pool: Account<'info, Pool>,
    /// CHECK: system-owned PDA that owns the vault token accounts and signs CPIs. Seeds checked.
    #[account(mut, seeds = [VAULT_AUTH_SEED, pool.key().as_ref()], bump)]
    pub vault_auth: UncheckedAccount<'info>,
    /// CHECK: owner/mint checked in handler (must be owned by vault_auth, mint = collateral_mint)
    pub vault_usdc: UncheckedAccount<'info>,
    /// CHECK: any SPL mint; pm-AMM markets bought later must use the same mint (checked in `propose`)
    pub collateral_mint: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Join<'info> {
    #[account(mut)]
    pub wallet: Signer<'info>,
    #[account(mut)]
    pub pool: Account<'info, Pool>,
    #[account(init, payer = wallet, space = 8 + Member::INIT_SPACE,
        seeds = [MEMBER_SEED, pool.key().as_ref(), wallet.key().as_ref()], bump)]
    pub member: Account<'info, Member>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct MemberMoney<'info> {
    pub wallet: Signer<'info>,
    #[account(mut)]
    pub pool: Account<'info, Pool>,
    #[account(mut, seeds = [MEMBER_SEED, pool.key().as_ref(), wallet.key().as_ref()], bump = member.bump)]
    pub member: Account<'info, Member>,
    /// CHECK: seeds checked
    #[account(seeds = [VAULT_AUTH_SEED, pool.key().as_ref()], bump = pool.auth_bump)]
    pub vault_auth: UncheckedAccount<'info>,
    /// CHECK: must be the pool's recorded vault token account
    #[account(mut, address = pool.vault_usdc @ PoolError::WrongVault)]
    pub vault_usdc: UncheckedAccount<'info>,
    /// CHECK: member's token account; owner checked in handler, mint enforced by the token program transfer
    #[account(mut)]
    pub member_usdc: UncheckedAccount<'info>,
    /// CHECK: address checked in token_transfer
    pub token_program: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct Propose<'info> {
    pub wallet: Signer<'info>,
    #[account(mut)]
    pub pool: Account<'info, Pool>,
    #[account(mut, seeds = [MEMBER_SEED, pool.key().as_ref(), wallet.key().as_ref()], bump = member.bump)]
    pub member: Account<'info, Member>,
    pub market: Account<'info, PmMarket>,
}

#[derive(Accounts)]
pub struct Vote<'info> {
    pub wallet: Signer<'info>,
    #[account(mut)]
    pub pool: Account<'info, Pool>,
    #[account(mut, seeds = [MEMBER_SEED, pool.key().as_ref(), wallet.key().as_ref()], bump = member.bump)]
    pub member: Account<'info, Member>,
}

#[derive(Accounts)]
pub struct Cancel<'info> {
    pub wallet: Signer<'info>,
    #[account(mut)]
    pub pool: Account<'info, Pool>,
}

/// Shared by `execute` and `claim`. pm-AMM validates every market account itself.
#[derive(Accounts)]
pub struct Trade<'info> {
    #[account(mut)]
    pub pool: Account<'info, Pool>,
    /// CHECK: seeds checked; signs pm-AMM CPIs
    #[account(mut, seeds = [VAULT_AUTH_SEED, pool.key().as_ref()], bump = pool.auth_bump)]
    pub vault_auth: UncheckedAccount<'info>,
    /// CHECK: checked against pool.vault_usdc
    #[account(mut)]
    pub vault_usdc: UncheckedAccount<'info>,
    /// CHECK: token account owned by vault_auth (checked)
    #[account(mut)]
    pub vault_yes: UncheckedAccount<'info>,
    /// CHECK: token account owned by vault_auth (checked)
    #[account(mut)]
    pub vault_no: UncheckedAccount<'info>,
    /// CHECK: checked against proposal/position market; validated by pm-AMM
    #[account(mut)]
    pub market: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(address = pool.collateral_mint @ PoolError::WrongMint)]
    pub collateral_mint: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub yes_mint: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub no_mint: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub pm_vault: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub pool_yes: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub pool_no: UncheckedAccount<'info>,
    /// CHECK: address checked by pm-AMM
    pub token_program: UncheckedAccount<'info>,
    pub pm_amm_program: Program<'info, PmAmm>,
}

#[error_code]
pub enum PoolError {
    #[msg("Pool name too long")]
    NameTooLong,
    #[msg("Threshold must be 1..9999 bps")]
    BadThreshold,
    #[msg("Wrong collateral mint")]
    WrongMint,
    #[msg("Vault token account must be owned by the pool's vault authority")]
    WrongVaultOwner,
    #[msg("Not the pool's vault token account")]
    WrongVault,
    #[msg("Token account is not owned by the signer")]
    WrongTokenOwner,
    #[msg("Not an SPL token account")]
    NotATokenAccount,
    #[msg("Pool must be idle (no open proposal or position)")]
    NotIdle,
    #[msg("No open proposal")]
    NoProposal,
    #[msg("Pool is not holding a position")]
    NotHolding,
    #[msg("Only members with shares can propose")]
    NotAMember,
    #[msg("Amount must be > 0 and ≤ pool USDC")]
    BadAmount,
    #[msg("Already voted, no shares, or no open proposal")]
    CannotVote,
    #[msg("Only the proposer can cancel")]
    NotProposer,
    #[msg("Approval threshold not met")]
    ThresholdNotMet,
    #[msg("Market does not match the proposal/position")]
    WrongMarket,
    #[msg("Market already resolved")]
    MarketResolved,
    #[msg("Market not resolved yet")]
    MarketNotResolved,
    #[msg("Not enough shares")]
    InsufficientShares,
    #[msg("Arithmetic overflow")]
    Overflow,
    #[msg("Invalid pool state")]
    BadState,
    #[msg("Amount too small or zero")]
    ZeroAmount,
    #[msg("Pool has shares but no USDC")]
    EmptyPool,
}

impl From<MathError> for PoolError {
    fn from(e: MathError) -> Self {
        match e {
            MathError::ZeroAmount => PoolError::ZeroAmount,
            MathError::Overflow => PoolError::Overflow,
            MathError::InsufficientShares => PoolError::InsufficientShares,
            MathError::EmptyPool => PoolError::EmptyPool,
            MathError::NotIdle => PoolError::NotIdle,
        }
    }
}
