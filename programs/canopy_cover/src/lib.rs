//! Canopy Cover — Pyth-settled price-threshold markets on the unmodified pm-AMM (Path A, SPEC D4).
//!
//! - `cover_authority` (system-owned PDA of this program) is the pm-AMM market authority and payer.
//! - Each market's resolution rule is stored on-chain in a `CoverMarket` account at creation and
//!   cannot be changed. `resolve` is permissionless: anyone (normally the keeper) submits the Pyth
//!   price update; the program, not the caller, decides the outcome (rule.rs, SPEC D8).
//! - If no valid update lands inside the window, anyone can flag the market UNRESOLVED; only then
//!   may the admin escalate with an explicit side (logged, shown in the UI as admin-resolved).
//! - Users buy/claim directly against pm-AMM (mint_pair + swap_yes_no, claim_winnings), proven in S1.
//!
//! Not audited. Devnet only.
#![allow(unexpected_cfgs)]

use anchor_lang::prelude::*;
use anchor_lang::system_program;
use pyth_solana_receiver_sdk::price_update::{PriceUpdateV2, VerificationLevel};

pub mod rule;
use rule::{Comparator, Observation, RuleError, RuleParams};

declare_id!("9rzc1Lizcmf3a7x3hrVR41ARvCbmCN3XeWNdZQEv1U29");

declare_program!(pm_amm);
use pm_amm::accounts::Market as PmMarket;
use pm_amm::program::PmAmm;
use pm_amm::types::Side;

pub const AUTH_SEED: &[u8] = b"cover_authority";
pub const CONFIG_SEED: &[u8] = b"config";
pub const COVER_SEED: &[u8] = b"cover";
pub const MAX_LABEL_LEN: usize = 32;

/// Fixed rule parameters for user-created markets (same defaults the admin scripts use).
pub const USER_WINDOW_SECS: i64 = 300;
pub const USER_MAX_CONF_BPS: u64 = 50;
pub const USER_MIN_LEAD_SECS: i64 = 120;
pub const USER_MAX_LEAD_SECS: i64 = 30 * 86_400;
/// User-created markets must use Canopy's devnet test-USDC (app/src/config/devnet.json `collateralMint`).
pub const USER_COLLATERAL_MINT: Pubkey = pubkey!("2sLHgXTt89g94NwZQfwMEpUJ2Q7uLESqiD1tim6wjk9X");

pub const STATUS_OPEN: u8 = 0;
pub const STATUS_RESOLVED: u8 = 1;
pub const STATUS_UNRESOLVED: u8 = 2;
pub const STATUS_ADMIN_RESOLVED: u8 = 3;

/// pm-AMM initialize_market CPI signed by our PDA. Works for any accounts struct with these field names.
macro_rules! cpi_init_market {
    ($a:expr, $bump:expr, $market_id:expr, $end_ts:expr, $name:expr, $price_bps:expr) => {{
        let signer: &[&[&[u8]]] = &[&[AUTH_SEED, &[$bump]]];
        pm_amm::cpi::initialize_market(
            CpiContext::new_with_signer(
                $a.pm_amm_program.key(),
                pm_amm::cpi::accounts::InitializeMarket {
                    authority: $a.cover_authority.to_account_info(),
                    market: $a.market.to_account_info(),
                    collateral_mint: $a.collateral_mint.to_account_info(),
                    yes_mint: $a.yes_mint.to_account_info(),
                    no_mint: $a.no_mint.to_account_info(),
                    vault: $a.vault.to_account_info(),
                    pool_yes: $a.pool_yes.to_account_info(),
                    pool_no: $a.pool_no.to_account_info(),
                    yes_metadata: $a.yes_metadata.to_account_info(),
                    no_metadata: $a.no_metadata.to_account_info(),
                    token_metadata_program: $a.token_metadata_program.to_account_info(),
                    system_program: $a.system_program.to_account_info(),
                    token_program: $a.token_program.to_account_info(),
                    rent: $a.rent.to_account_info(),
                },
                signer,
            ),
            $market_id,
            $end_ts,
            $name,
            $price_bps,
        )
    }};
}

#[allow(clippy::too_many_arguments)]
fn write_cover(cm: &mut CoverMarket, pm_market: Pubkey, feed_id: [u8; 32], comparator: u8, strike: i64, expo: i32,
               expiry: i64, window_secs: i64, max_conf_bps: u64, label: String, bump: u8) {
    cm.pm_market = pm_market;
    cm.feed_id = feed_id;
    cm.comparator = comparator;
    cm.strike = strike;
    cm.expo = expo;
    cm.expiry = expiry;
    cm.window_secs = window_secs;
    cm.max_conf_bps = max_conf_bps;
    cm.status = STATUS_OPEN;
    cm.yes_won = false;
    cm.resolved_price = 0;
    cm.resolved_conf = 0;
    cm.resolved_publish_time = 0;
    cm.label = label;
    cm.bump = bump;
}

#[program]
pub mod canopy_cover {
    use super::*;

    /// One-time: record the admin allowed to create markets (and escalate UNRESOLVED ones).
    pub fn initialize_config(ctx: Context<InitializeConfig>) -> Result<()> {
        let c = &mut ctx.accounts.config;
        c.admin = ctx.accounts.admin.key();
        c.bump = ctx.bumps.config;
        Ok(())
    }

    /// Create a pm-AMM market whose authority is our PDA, and store its resolution rule.
    #[allow(clippy::too_many_arguments)]
    pub fn create_cover_market(
        ctx: Context<CreateCoverMarket>,
        market_id: u64,
        end_ts: i64,
        name: String,
        initial_price_bps: u16,
        feed_id: [u8; 32],
        comparator: u8,
        strike: i64,
        expo: i32,
        window_secs: i64,
        max_conf_bps: u64,
        label: String,
    ) -> Result<()> {
        require!(Comparator::from_u8(comparator).is_some(), CoverError::BadComparator);
        require!(label.len() <= MAX_LABEL_LEN, CoverError::LabelTooLong);
        require!(strike > 0, CoverError::BadStrike);
        require!(window_secs > 0 && window_secs <= 3_600, CoverError::BadWindow);
        require!(max_conf_bps > 0 && max_conf_bps <= 1_000, CoverError::BadConf);

        let a = &ctx.accounts;
        cpi_init_market!(a, ctx.bumps.cover_authority, market_id, end_ts, name, initial_price_bps)?;
        let pm_market = ctx.accounts.market.key();
        let cm = &mut ctx.accounts.cover_market;
        write_cover(cm, pm_market, feed_id, comparator, strike, expo, end_ts, window_secs, max_conf_bps, label, ctx.bumps.cover_market);
        msg!(
            "COVER created: market={} feed={:?} cmp={} strike={} expo={} expiry={} window={} max_conf_bps={}",
            cm.pm_market, feed_id, comparator, strike, expo, end_ts, window_secs, max_conf_bps
        );
        Ok(())
    }

    /// Permissionless: any wallet creates a market with the fixed user rule (5-min window, 0.5% conf).
    /// The creator pays for the cover record and refunds, in this same instruction, every lamport our PDA
    /// spent creating the pm-AMM accounts — so user markets can never drain the PDA.
    #[allow(clippy::too_many_arguments)]
    pub fn create_user_market(
        ctx: Context<CreateUserMarket>,
        market_id: u64,
        end_ts: i64,
        name: String,
        initial_price_bps: u16,
        feed_id: [u8; 32],
        comparator: u8,
        strike: i64,
        expo: i32,
        label: String,
    ) -> Result<()> {
        require!(Comparator::from_u8(comparator).is_some(), CoverError::BadComparator);
        require!(label.len() <= MAX_LABEL_LEN, CoverError::LabelTooLong);
        require!(strike > 0, CoverError::BadStrike);
        require!((100..=9_900).contains(&initial_price_bps), CoverError::BadOpenPrice);
        // The feed must be a real Pyth feed whose exponent matches the strike, so the market can settle as labelled.
        let p = ctx.accounts.price_update.get_price_unchecked(&feed_id)?;
        require!(p.exponent == expo, CoverError::ExponentMismatch);
        let now = Clock::get()?.unix_timestamp;
        require!(
            end_ts >= now + USER_MIN_LEAD_SECS && end_ts <= now + USER_MAX_LEAD_SECS,
            CoverError::BadExpiry
        );

        let before = ctx.accounts.cover_authority.lamports();
        let a = &ctx.accounts;
        cpi_init_market!(a, ctx.bumps.cover_authority, market_id, end_ts, name, initial_price_bps)?;
        let spent = before.saturating_sub(ctx.accounts.cover_authority.lamports());
        if spent > 0 {
            system_program::transfer(
                CpiContext::new(ctx.accounts.system_program.key(), system_program::Transfer {
                    from: ctx.accounts.creator.to_account_info(),
                    to: ctx.accounts.cover_authority.to_account_info(),
                }),
                spent,
            )?;
        }

        let pm_market = ctx.accounts.market.key();
        let creator = ctx.accounts.creator.key();
        let cm = &mut ctx.accounts.cover_market;
        write_cover(cm, pm_market, feed_id, comparator, strike, expo, end_ts, USER_WINDOW_SECS, USER_MAX_CONF_BPS, label, ctx.bumps.cover_market);
        msg!(
            "COVER created by user {}: market={} feed={:?} cmp={} strike={} expo={} expiry={} window={} max_conf_bps={} pda_refund={}",
            creator, pm_market, feed_id, comparator, strike, expo, end_ts, USER_WINDOW_SECS, USER_MAX_CONF_BPS, spent
        );
        Ok(())
    }

    /// Permissionless: resolve from a Pyth PriceUpdateV2 using ONLY the stored rule.
    pub fn resolve(ctx: Context<Resolve>) -> Result<()> {
        let cm = &ctx.accounts.cover_market;
        require!(cm.status == STATUS_OPEN, CoverError::NotOpen);
        let pu = &ctx.accounts.price_update;
        // Feed id is enforced by the SDK; exponent must match the strike's.
        let p = pu.get_price_unchecked(&cm.feed_id)?;
        require!(p.exponent == cm.expo, CoverError::ExponentMismatch);
        let obs = Observation {
            price: p.price,
            conf: p.conf,
            publish_time: p.publish_time,
            fully_verified: pu.verification_level.gte(VerificationLevel::Full),
        };
        let yes_won = rule::evaluate(&cm.params(), &obs).map_err(CoverError::from)?;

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
            if yes_won { Side::Yes } else { Side::No },
        )?;

        let cm = &mut ctx.accounts.cover_market;
        cm.status = STATUS_RESOLVED;
        cm.yes_won = yes_won;
        cm.resolved_price = p.price;
        cm.resolved_conf = p.conf;
        cm.resolved_publish_time = p.publish_time;
        msg!(
            "COVER resolved from Pyth: price={} conf={} expo={} publish_time={} expiry={} strike={} cmp={} -> {}",
            p.price, p.conf, p.exponent, p.publish_time, cm.expiry, cm.strike, cm.comparator,
            if yes_won { "YES" } else { "NO" }
        );
        Ok(())
    }

    /// Permissionless: after the window closes with no valid update, flag UNRESOLVED (escalate to human).
    pub fn mark_unresolved(ctx: Context<MarkUnresolved>) -> Result<()> {
        let cm = &mut ctx.accounts.cover_market;
        require!(cm.status == STATUS_OPEN, CoverError::NotOpen);
        require!(
            rule::window_closed(&cm.params(), Clock::get()?.unix_timestamp),
            CoverError::WindowStillOpen
        );
        cm.status = STATUS_UNRESOLVED;
        msg!("COVER UNRESOLVED: market={} — escalated to human", cm.pm_market);
        Ok(())
    }

    /// Admin-only escalation for UNRESOLVED markets. Recorded as ADMIN_RESOLVED and shown as such.
    pub fn admin_resolve(ctx: Context<AdminResolve>, yes_won: bool) -> Result<()> {
        require!(
            ctx.accounts.cover_market.status == STATUS_UNRESOLVED,
            CoverError::NotUnresolved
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
            if yes_won { Side::Yes } else { Side::No },
        )?;
        let cm = &mut ctx.accounts.cover_market;
        cm.status = STATUS_ADMIN_RESOLVED;
        cm.yes_won = yes_won;
        msg!("COVER ADMIN_RESOLVED (escalation): market={} -> {}", cm.pm_market, if yes_won { "YES" } else { "NO" });
        Ok(())
    }
}

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct CoverMarket {
    pub pm_market: Pubkey,
    pub feed_id: [u8; 32],
    pub comparator: u8,
    pub strike: i64,
    pub expo: i32,
    pub expiry: i64,
    pub window_secs: i64,
    pub max_conf_bps: u64,
    pub status: u8,
    pub yes_won: bool,
    pub resolved_price: i64,
    pub resolved_conf: u64,
    pub resolved_publish_time: i64,
    #[max_len(32)]
    pub label: String,
    pub bump: u8,
}

impl CoverMarket {
    pub fn params(&self) -> RuleParams {
        RuleParams {
            comparator: Comparator::from_u8(self.comparator).unwrap_or(Comparator::Below),
            strike: self.strike,
            expiry: self.expiry,
            window_secs: self.window_secs,
            max_conf_bps: self.max_conf_bps,
        }
    }
}

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [CONFIG_SEED], bump)]
    pub config: Account<'info, Config>,
    pub system_program: Program<'info, System>,
}

/// pm-AMM validates every market account itself; we pass them through unchecked.
#[derive(Accounts)]
pub struct CreateCoverMarket<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin @ CoverError::NotAdmin)]
    pub config: Account<'info, Config>,
    #[account(
        init, payer = admin, space = 8 + CoverMarket::INIT_SPACE,
        seeds = [COVER_SEED, market.key().as_ref()], bump
    )]
    pub cover_market: Account<'info, CoverMarket>,
    /// System-owned PDA holding SOL; signs + pays as pm-AMM `authority`.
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

/// Same accounts as CreateCoverMarket, but any signer may create (no config / admin check).
#[derive(Accounts)]
pub struct CreateUserMarket<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    #[account(
        init, payer = creator, space = 8 + CoverMarket::INIT_SPACE,
        seeds = [COVER_SEED, market.key().as_ref()], bump
    )]
    pub cover_market: Account<'info, CoverMarket>,
    #[account(mut, seeds = [AUTH_SEED], bump)]
    pub cover_authority: SystemAccount<'info>,
    /// CHECK: validated by pm-AMM (PDA init)
    #[account(mut)]
    pub market: UncheckedAccount<'info>,
    /// CHECK: must be Canopy's test-USDC; further validated by pm-AMM
    #[account(address = USER_COLLATERAL_MINT @ CoverError::WrongCollateral)]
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
    /// Pyth price update for `feed_id` (feed id checked by the SDK, exponent checked against `expo`).
    pub price_update: Account<'info, PriceUpdateV2>,
}

#[derive(Accounts)]
pub struct Resolve<'info> {
    #[account(mut, seeds = [COVER_SEED, market.key().as_ref()], bump = cover_market.bump,
        constraint = cover_market.pm_market == market.key() @ CoverError::WrongMarket)]
    pub cover_market: Account<'info, CoverMarket>,
    #[account(seeds = [AUTH_SEED], bump)]
    pub cover_authority: SystemAccount<'info>,
    #[account(mut, constraint = market.authority == cover_authority.key() @ CoverError::NotOurMarket)]
    pub market: Account<'info, PmMarket>,
    pub price_update: Account<'info, PriceUpdateV2>,
    pub pm_amm_program: Program<'info, PmAmm>,
}

#[derive(Accounts)]
pub struct MarkUnresolved<'info> {
    #[account(mut)]
    pub cover_market: Account<'info, CoverMarket>,
}

#[derive(Accounts)]
pub struct AdminResolve<'info> {
    pub admin: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = admin @ CoverError::NotAdmin)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [COVER_SEED, market.key().as_ref()], bump = cover_market.bump,
        constraint = cover_market.pm_market == market.key() @ CoverError::WrongMarket)]
    pub cover_market: Account<'info, CoverMarket>,
    #[account(seeds = [AUTH_SEED], bump)]
    pub cover_authority: SystemAccount<'info>,
    #[account(mut, constraint = market.authority == cover_authority.key() @ CoverError::NotOurMarket)]
    pub market: Account<'info, PmMarket>,
    pub pm_amm_program: Program<'info, PmAmm>,
}

#[error_code]
pub enum CoverError {
    #[msg("Price update is not fully verified")]
    NotFullyVerified,
    #[msg("Pyth publish_time is before expiry")]
    TooEarly,
    #[msg("Pyth publish_time is after expiry + window")]
    TooLate,
    #[msg("Non-positive price")]
    NonPositivePrice,
    #[msg("Confidence interval too wide")]
    ConfidenceTooWide,
    #[msg("Price exponent differs from the market's strike exponent")]
    ExponentMismatch,
    #[msg("Market is not open")]
    NotOpen,
    #[msg("Market is not flagged UNRESOLVED")]
    NotUnresolved,
    #[msg("Resolution window has not closed yet")]
    WindowStillOpen,
    #[msg("Signer is not the Canopy admin")]
    NotAdmin,
    #[msg("Cover record does not match this market")]
    WrongMarket,
    #[msg("Market authority is not this program's PDA")]
    NotOurMarket,
    #[msg("Comparator must be 0 (BELOW) or 1 (ABOVE)")]
    BadComparator,
    #[msg("Label too long")]
    LabelTooLong,
    #[msg("Strike must be positive")]
    BadStrike,
    #[msg("Window must be 1..=3600 seconds")]
    BadWindow,
    #[msg("max_conf_bps must be 1..=1000")]
    BadConf,
    #[msg("Opening price must be 1%..99%")]
    BadOpenPrice,
    #[msg("Expiry must be 2 minutes to 30 days from now")]
    BadExpiry,
    #[msg("User markets must use Canopy test-USDC as collateral")]
    WrongCollateral,
}

impl From<RuleError> for CoverError {
    fn from(e: RuleError) -> Self {
        match e {
            RuleError::NotFullyVerified => CoverError::NotFullyVerified,
            RuleError::TooEarly => CoverError::TooEarly,
            RuleError::TooLate => CoverError::TooLate,
            RuleError::NonPositivePrice => CoverError::NonPositivePrice,
            RuleError::ConfidenceTooWide => CoverError::ConfidenceTooWide,
        }
    }
}
