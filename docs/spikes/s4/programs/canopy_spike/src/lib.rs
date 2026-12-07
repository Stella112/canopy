//! THROWAWAY S4 spike program. Not production code; not audited.
//!
//! Proves on devnet:
//!  1. `read_price`        — reading a Pyth PriceUpdateV2 inside a transaction (S2 gate).
//!  2. `create_market`     — a system-owned PDA of this program becomes the pm-AMM market authority via CPI (Path A).
//!  3. `resolve_from_pyth` — this program resolves that market from a Pyth price via CPI, signed by the PDA (Path A).
//!  4. `vault_buy_yes` / `vault_claim` — a PDA-owned vault buys YES (mint_pair + swap_yes_no) and claims via CPI (S4).
//!
//! Sources: pm-AMM interface = idls/pm_amm.json (deployed "Sprint 20" IDL, verified in S1).
//! CpiContext::new / new_with_signer(program_id: Pubkey, ..) per anchor-lang-1.0.2/src/context.rs:188-198.
//! PriceUpdateV2 API per pyth-solana-receiver-sdk-2.0.0/src/price_update.rs.
#![allow(unexpected_cfgs)]

use anchor_lang::prelude::*;
use pyth_solana_receiver_sdk::price_update::{get_feed_id_from_hex, PriceUpdateV2, VerificationLevel};

declare_id!("65NZziF4xSXpfnXyBXeEV7a1JxMf6KNHegouus34Wtwn");

declare_program!(pm_amm);
use pm_amm::accounts::Market as PmMarket;
use pm_amm::program::PmAmm;
use pm_amm::types::{Side, YesNoDirection};

pub const AUTH_SEED: &[u8] = b"cover_authority";
pub const VAULT_SEED: &[u8] = b"pool_vault";

#[program]
pub mod canopy_spike {
    use super::*;

    /// (1) Read a Pyth price inside a tx. Full verification + max age enforced by the SDK.
    pub fn read_price(ctx: Context<ReadPrice>, feed_id_hex: String, max_age_secs: u64) -> Result<()> {
        let feed_id = get_feed_id_from_hex(&feed_id_hex)?;
        let p = ctx
            .accounts
            .price_update
            .get_price_no_older_than(&Clock::get()?, max_age_secs, &feed_id)?;
        msg!(
            "PYTH read: price={} conf={} expo={} publish_time={} now={}",
            p.price,
            p.conf,
            p.exponent,
            p.publish_time,
            Clock::get()?.unix_timestamp
        );
        Ok(())
    }

    /// (2) CPI initialize_market with our PDA as authority AND payer.
    pub fn create_market(
        ctx: Context<CreateMarket>,
        market_id: u64,
        end_ts: i64,
        name: String,
        initial_price_bps: u16,
    ) -> Result<()> {
        let bump = ctx.bumps.cover_authority;
        let signer: &[&[&[u8]]] = &[&[AUTH_SEED, &[bump]]];
        let a = &ctx.accounts;
        let cpi_accounts = pm_amm::cpi::accounts::InitializeMarket {
            authority: a.cover_authority.to_account_info(),
            market: a.market.to_account_info(),
            collateral_mint: a.collateral_mint.to_account_info(),
            yes_mint: a.yes_mint.to_account_info(),
            no_mint: a.no_mint.to_account_info(),
            vault: a.vault.to_account_info(),
            pool_yes: a.pool_yes.to_account_info(),
            pool_no: a.pool_no.to_account_info(),
            yes_metadata: a.yes_metadata.to_account_info(),
            no_metadata: a.no_metadata.to_account_info(),
            token_metadata_program: a.token_metadata_program.to_account_info(),
            system_program: a.system_program.to_account_info(),
            token_program: a.token_program.to_account_info(),
            rent: a.rent.to_account_info(),
        };
        pm_amm::cpi::initialize_market(
            CpiContext::new_with_signer(a.pm_amm_program.key(), cpi_accounts, signer),
            market_id,
            end_ts,
            name,
            initial_price_bps,
        )
    }

    /// (3) Resolve from Pyth per the proposed rule (SPEC D8):
    /// expiry <= publish_time <= expiry + window, verification Full, conf/price <= max_conf_bps.
    /// `strike` is in the feed's own exponent. `above`: YES wins if price > strike, else if price < strike.
    pub fn resolve_from_pyth(
        ctx: Context<ResolveFromPyth>,
        feed_id_hex: String,
        strike: i64,
        above: bool,
        window_secs: i64,
        max_conf_bps: u64,
    ) -> Result<()> {
        let market = &ctx.accounts.market;
        let pu = &ctx.accounts.price_update;
        require!(
            pu.verification_level.gte(VerificationLevel::Full),
            SpikeError::NotFullyVerified
        );
        let feed_id = get_feed_id_from_hex(&feed_id_hex)?;
        let p = pu.get_price_unchecked(&feed_id)?;
        require!(
            p.publish_time >= market.end_ts && p.publish_time <= market.end_ts + window_secs,
            SpikeError::OutsideResolutionWindow
        );
        require!(p.price > 0, SpikeError::BadPrice);
        require!(
            (p.conf as u128) * 10_000 <= (p.price as u128) * (max_conf_bps as u128),
            SpikeError::ConfidenceTooWide
        );
        let yes_wins = if above { p.price > strike } else { p.price < strike };
        msg!(
            "RESOLVE from Pyth: price={} conf={} expo={} publish_time={} end_ts={} strike={} above={} -> {}",
            p.price,
            p.conf,
            p.exponent,
            p.publish_time,
            market.end_ts,
            strike,
            above,
            if yes_wins { "YES" } else { "NO" }
        );
        let bump = ctx.bumps.cover_authority;
        let signer: &[&[&[u8]]] = &[&[AUTH_SEED, &[bump]]];
        pm_amm::cpi::resolve_market(
            CpiContext::new_with_signer(
                ctx.accounts.pm_amm_program.key(),
                pm_amm::cpi::accounts::ResolveMarket {
                    signer: ctx.accounts.cover_authority.to_account_info(),
                    market: ctx.accounts.market.to_account_info(),
                },
                signer,
            ),
            if yes_wins { Side::Yes } else { Side::No },
        )
    }

    /// (4a) PDA vault buys YES: mint_pair(amount) + swap_yes_no(NoToYes, amount, min_out).
    pub fn vault_buy_yes(ctx: Context<VaultTrade>, amount: u64, min_out: u64) -> Result<()> {
        let bump = ctx.bumps.pool_vault;
        let signer: &[&[&[u8]]] = &[&[VAULT_SEED, &[bump]]];
        let a = &ctx.accounts;
        pm_amm::cpi::mint_pair(
            CpiContext::new_with_signer(
                a.pm_amm_program.key(),
                pm_amm::cpi::accounts::MintPair {
                    signer: a.pool_vault.to_account_info(),
                    market: a.market.to_account_info(),
                    collateral_mint: a.collateral_mint.to_account_info(),
                    yes_mint: a.yes_mint.to_account_info(),
                    no_mint: a.no_mint.to_account_info(),
                    vault: a.vault.to_account_info(),
                    user_collateral: a.vault_collateral.to_account_info(),
                    user_yes: a.vault_yes.to_account_info(),
                    user_no: a.vault_no.to_account_info(),
                    token_program: a.token_program.to_account_info(),
                },
                signer,
            ),
            amount,
        )?;
        pm_amm::cpi::swap_yes_no(
            CpiContext::new_with_signer(
                a.pm_amm_program.key(),
                pm_amm::cpi::accounts::SwapYesNo {
                    signer: a.pool_vault.to_account_info(),
                    market: a.market.to_account_info(),
                    yes_mint: a.yes_mint.to_account_info(),
                    no_mint: a.no_mint.to_account_info(),
                    pool_yes: a.pool_yes.to_account_info(),
                    pool_no: a.pool_no.to_account_info(),
                    user_yes: a.vault_yes.to_account_info(),
                    user_no: a.vault_no.to_account_info(),
                    token_program: a.token_program.to_account_info(),
                },
                signer,
            ),
            YesNoDirection::NoToYes,
            amount,
            min_out,
        )
    }

    /// (4b) PDA vault claims winnings after resolution.
    pub fn vault_claim(ctx: Context<VaultTrade>) -> Result<()> {
        let bump = ctx.bumps.pool_vault;
        let signer: &[&[&[u8]]] = &[&[VAULT_SEED, &[bump]]];
        let a = &ctx.accounts;
        pm_amm::cpi::claim_winnings(
            CpiContext::new_with_signer(
                a.pm_amm_program.key(),
                pm_amm::cpi::accounts::ClaimWinnings {
                    signer: a.pool_vault.to_account_info(),
                    market: a.market.to_account_info(),
                    collateral_mint: a.collateral_mint.to_account_info(),
                    yes_mint: a.yes_mint.to_account_info(),
                    no_mint: a.no_mint.to_account_info(),
                    vault: a.vault.to_account_info(),
                    user_yes: a.vault_yes.to_account_info(),
                    user_no: a.vault_no.to_account_info(),
                    user_collateral: a.vault_collateral.to_account_info(),
                    token_program: a.token_program.to_account_info(),
                },
                signer,
            ),
            0,
        )
    }
}

#[derive(Accounts)]
pub struct ReadPrice<'info> {
    pub price_update: Account<'info, PriceUpdateV2>,
}

/// pm-AMM validates every market account itself; we pass them through unchecked.
#[derive(Accounts)]
pub struct CreateMarket<'info> {
    /// System-owned PDA (no data) holding SOL; signs + pays as pm-AMM `authority`.
    #[account(mut, seeds = [AUTH_SEED], bump)]
    pub cover_authority: SystemAccount<'info>,
    /// CHECK: validated by pm-AMM (PDA init)
    #[account(mut)]
    pub market: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    pub collateral_mint: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub yes_mint: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub no_mint: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub vault: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub pool_yes: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub pool_no: UncheckedAccount<'info>,
    /// CHECK: Metaplex PDA, validated by Metaplex
    #[account(mut)]
    pub yes_metadata: UncheckedAccount<'info>,
    /// CHECK: Metaplex PDA, validated by Metaplex
    #[account(mut)]
    pub no_metadata: UncheckedAccount<'info>,
    /// CHECK: address checked by pm-AMM
    pub token_metadata_program: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
    /// CHECK: address checked by pm-AMM
    pub token_program: UncheckedAccount<'info>,
    /// CHECK: rent sysvar, checked by pm-AMM
    pub rent: UncheckedAccount<'info>,
    pub pm_amm_program: Program<'info, PmAmm>,
}

#[derive(Accounts)]
pub struct ResolveFromPyth<'info> {
    #[account(seeds = [AUTH_SEED], bump)]
    pub cover_authority: SystemAccount<'info>,
    #[account(mut, constraint = market.authority == cover_authority.key() @ SpikeError::NotOurMarket)]
    pub market: Account<'info, PmMarket>,
    pub price_update: Account<'info, PriceUpdateV2>,
    pub pm_amm_program: Program<'info, PmAmm>,
}

#[derive(Accounts)]
pub struct VaultTrade<'info> {
    /// PDA that owns the vault token accounts and signs pm-AMM calls.
    #[account(mut, seeds = [VAULT_SEED], bump)]
    pub pool_vault: SystemAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub market: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    pub collateral_mint: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub yes_mint: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub no_mint: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub vault: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub pool_yes: UncheckedAccount<'info>,
    /// CHECK: validated by pm-AMM
    #[account(mut)]
    pub pool_no: UncheckedAccount<'info>,
    /// CHECK: token account owned by pool_vault, validated by pm-AMM
    #[account(mut)]
    pub vault_collateral: UncheckedAccount<'info>,
    /// CHECK: token account owned by pool_vault, validated by pm-AMM
    #[account(mut)]
    pub vault_yes: UncheckedAccount<'info>,
    /// CHECK: token account owned by pool_vault, validated by pm-AMM
    #[account(mut)]
    pub vault_no: UncheckedAccount<'info>,
    /// CHECK: address checked by pm-AMM
    pub token_program: UncheckedAccount<'info>,
    pub pm_amm_program: Program<'info, PmAmm>,
}

#[error_code]
pub enum SpikeError {
    #[msg("Price update is not fully verified")]
    NotFullyVerified,
    #[msg("Pyth publish_time outside [expiry, expiry + window]")]
    OutsideResolutionWindow,
    #[msg("Non-positive price")]
    BadPrice,
    #[msg("Confidence interval too wide")]
    ConfidenceTooWide,
    #[msg("Market authority is not this program's PDA")]
    NotOurMarket,
}
