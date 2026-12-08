//! Canopy Economy — official-statistics markets (inflation, fuel prices, interest rates) on the unmodified pm-AMM.
//!
//! - `economy_authority` (system-owned PDA of this program) is the pm-AMM market authority.
//! - Any wallet can create a market. Its question is fixed on-chain at creation: country, indicator,
//!   reference period, official source URL, comparator, threshold, trading close and resolution deadline.
//! - After trading closes, the configured ATTESTER submits the officially published figure plus an evidence
//!   URL and hash. The PROGRAM, not the attester, decides YES/NO by comparing the figure to the stored
//!   threshold (rule.rs). Trust assumption, shown in the UI: the attester reports the published figure honestly.
//! - If no figure is attested by the deadline, anyone can flag the market UNRESOLVED. There is no admin override.
//! - Buy / claim go straight to the pm-AMM, exactly like canopy_cover markets.
//!
//! Not audited. Devnet only.
#![allow(unexpected_cfgs)]

use anchor_lang::prelude::*;
use anchor_lang::system_program;

pub mod rule;
use rule::{Comparator, EconParams, RuleError};

declare_id!("BSCtsTVk19jN3tmsuEuMbUEnZ8ymUYhgBTd6udiQHUFk");

declare_program!(pm_amm);
use pm_amm::accounts::Market as PmMarket;
use pm_amm::program::PmAmm;
use pm_amm::types::Side;

pub const AUTH_SEED: &[u8] = b"economy_authority";
pub const CONFIG_SEED: &[u8] = b"config";
pub const ECON_SEED: &[u8] = b"econ";

pub const MIN_LEAD_SECS: i64 = 120;
pub const MAX_LEAD_SECS: i64 = 120 * 86_400;
pub const MAX_RESOLVE_SECS: i64 = 90 * 86_400;
/// Canopy's devnet test-USDC (same as canopy_cover user markets).
pub const COLLATERAL_MINT: Pubkey = pubkey!("2sLHgXTt89g94NwZQfwMEpUJ2Q7uLESqiD1tim6wjk9X");

pub const STATUS_OPEN: u8 = 0;
pub const STATUS_RESOLVED: u8 = 1;
pub const STATUS_UNRESOLVED: u8 = 2;

#[program]
pub mod canopy_economy {
    use super::*;

    /// One-time: record the admin and the attester key allowed to submit official figures.
    pub fn initialize_config(ctx: Context<InitializeConfig>, attester: Pubkey) -> Result<()> {
        let c = &mut ctx.accounts.config;
        c.admin = ctx.accounts.admin.key();
        c.attester = attester;
        c.bump = ctx.bumps.config;
        msg!("ECON config: admin={} attester={}", c.admin, attester);
        Ok(())
    }

    /// Permissionless market creation. The creator refunds, in this instruction, every lamport the PDA
    /// spends creating the pm-AMM accounts, and pays for the market record.
    #[allow(clippy::too_many_arguments)]
    pub fn create_economy_market(
        ctx: Context<CreateEconomyMarket>,
        market_id: u64,
        close_ts: i64,
        name: String,
        initial_price_bps: u16,
        country: [u8; 2],
        indicator: String,
        period: String,
        comparator: u8,
        threshold: i64,
        decimals: u8,
        source_url: String,
        resolve_deadline: i64,
        label: String,
    ) -> Result<()> {
        require!(Comparator::from_u8(comparator).is_some(), EconError::BadComparator);
        require!(country.iter().all(|b| b.is_ascii_uppercase()), EconError::BadCountry);
        require!(!indicator.is_empty() && indicator.len() <= 24, EconError::BadText);
        require!(!period.is_empty() && period.len() <= 16, EconError::BadText);
        require!(source_url.starts_with("https://") && source_url.len() <= 96, EconError::BadSource);
        require!(label.len() <= 32, EconError::BadText);
        require!(decimals <= 6, EconError::BadDecimals);
        require!((100..=9_900).contains(&initial_price_bps), EconError::BadOpenPrice);
        let now = Clock::get()?.unix_timestamp;
        require!(close_ts >= now + MIN_LEAD_SECS && close_ts <= now + MAX_LEAD_SECS, EconError::BadClose);
        require!(resolve_deadline > close_ts && resolve_deadline <= close_ts + MAX_RESOLVE_SECS, EconError::BadDeadline);

        let before = ctx.accounts.economy_authority.lamports();
        let bump = ctx.bumps.economy_authority;
        let signer: &[&[&[u8]]] = &[&[AUTH_SEED, &[bump]]];
        let a = &ctx.accounts;
        pm_amm::cpi::initialize_market(
            CpiContext::new_with_signer(
                a.pm_amm_program.key(),
                pm_amm::cpi::accounts::InitializeMarket {
                    authority: a.economy_authority.to_account_info(),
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
                },
                signer,
            ),
            market_id,
            close_ts,
            name,
            initial_price_bps,
        )?;
        let spent = before.saturating_sub(ctx.accounts.economy_authority.lamports());
        if spent > 0 {
            system_program::transfer(
                CpiContext::new(ctx.accounts.system_program.key(), system_program::Transfer {
                    from: ctx.accounts.creator.to_account_info(),
                    to: ctx.accounts.economy_authority.to_account_info(),
                }),
                spent,
            )?;
        }

        let em = &mut ctx.accounts.econ_market;
        em.pm_market = ctx.accounts.market.key();
        em.creator = ctx.accounts.creator.key();
        em.country = country;
        em.indicator = indicator;
        em.period = period;
        em.comparator = comparator;
        em.threshold = threshold;
        em.decimals = decimals;
        em.close_ts = close_ts;
        em.resolve_deadline = resolve_deadline;
        em.source_url = source_url;
        em.status = STATUS_OPEN;
        em.yes_won = false;
        em.attested_value = 0;
        em.attested_at = 0;
        em.evidence_url = String::new();
        em.evidence_hash = [0u8; 32];
        em.label = label;
        em.bump = ctx.bumps.econ_market;
        msg!(
            "ECON created: market={} country={} indicator={} period={} cmp={} threshold={} decimals={} close={} deadline={} source={} pda_refund={}",
            em.pm_market, String::from_utf8_lossy(&country), em.indicator, em.period, comparator, threshold, decimals,
            close_ts, resolve_deadline, em.source_url, spent
        );
        Ok(())
    }

    /// Attester submits the officially published figure; the program applies the stored rule and resolves.
    pub fn attest_and_resolve(
        ctx: Context<AttestAndResolve>,
        value: i64,
        evidence_url: String,
        evidence_hash: [u8; 32],
    ) -> Result<()> {
        require!(evidence_url.starts_with("https://") && evidence_url.len() <= 96, EconError::BadSource);
        let em = &ctx.accounts.econ_market;
        require!(em.status == STATUS_OPEN, EconError::NotOpen);
        let now = Clock::get()?.unix_timestamp;
        let yes_won = rule::evaluate(&em.params(), value, now).map_err(EconError::from)?;

        let bump = ctx.bumps.economy_authority;
        let signer: &[&[&[u8]]] = &[&[AUTH_SEED, &[bump]]];
        pm_amm::cpi::resolve_market(
            CpiContext::new_with_signer(
                ctx.accounts.pm_amm_program.key(),
                pm_amm::cpi::accounts::ResolveMarket {
                    signer: ctx.accounts.economy_authority.to_account_info(),
                    market: ctx.accounts.market.to_account_info(),
                },
                signer,
            ),
            if yes_won { Side::Yes } else { Side::No },
        )?;

        let em = &mut ctx.accounts.econ_market;
        em.status = STATUS_RESOLVED;
        em.yes_won = yes_won;
        em.attested_value = value;
        em.attested_at = now;
        em.evidence_url = evidence_url;
        em.evidence_hash = evidence_hash;
        msg!(
            "ECON resolved: market={} {} {} value={} threshold={} cmp={} attester={} evidence={} -> {}",
            em.pm_market, em.indicator, em.period, value, em.threshold, em.comparator,
            ctx.accounts.attester.key(), em.evidence_url, if yes_won { "YES" } else { "NO" }
        );
        Ok(())
    }

    /// Permissionless: no figure attested by the deadline → UNRESOLVED. No admin override exists.
    pub fn mark_unresolved(ctx: Context<MarkUnresolved>) -> Result<()> {
        let em = &mut ctx.accounts.econ_market;
        require!(em.status == STATUS_OPEN, EconError::NotOpen);
        require!(rule::deadline_passed(&em.params(), Clock::get()?.unix_timestamp), EconError::DeadlineNotPassed);
        em.status = STATUS_UNRESOLVED;
        msg!("ECON UNRESOLVED: market={} — no attested figure by the deadline", em.pm_market);
        Ok(())
    }
}

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    pub attester: Pubkey,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct EconMarket {
    pub pm_market: Pubkey,
    pub creator: Pubkey,
    pub country: [u8; 2],
    #[max_len(24)]
    pub indicator: String,
    #[max_len(16)]
    pub period: String,
    pub comparator: u8,
    pub threshold: i64,
    pub decimals: u8,
    pub close_ts: i64,
    pub resolve_deadline: i64,
    #[max_len(96)]
    pub source_url: String,
    pub status: u8,
    pub yes_won: bool,
    pub attested_value: i64,
    pub attested_at: i64,
    #[max_len(96)]
    pub evidence_url: String,
    pub evidence_hash: [u8; 32],
    #[max_len(32)]
    pub label: String,
    pub bump: u8,
}

impl EconMarket {
    pub fn params(&self) -> EconParams {
        EconParams {
            comparator: Comparator::from_u8(self.comparator).unwrap_or(Comparator::Below),
            threshold: self.threshold,
            close_ts: self.close_ts,
            resolve_deadline: self.resolve_deadline,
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
pub struct CreateEconomyMarket<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,
    #[account(init, payer = creator, space = 8 + EconMarket::INIT_SPACE, seeds = [ECON_SEED, market.key().as_ref()], bump)]
    pub econ_market: Account<'info, EconMarket>,
    #[account(mut, seeds = [AUTH_SEED], bump)]
    pub economy_authority: SystemAccount<'info>,
    /// CHECK: validated by pm-AMM (PDA init)
    #[account(mut)]
    pub market: UncheckedAccount<'info>,
    /// CHECK: must be Canopy's test-USDC; further validated by pm-AMM
    #[account(address = COLLATERAL_MINT @ EconError::WrongCollateral)]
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
pub struct AttestAndResolve<'info> {
    pub attester: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = attester @ EconError::NotAttester)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [ECON_SEED, market.key().as_ref()], bump = econ_market.bump,
        constraint = econ_market.pm_market == market.key() @ EconError::WrongMarket)]
    pub econ_market: Account<'info, EconMarket>,
    #[account(seeds = [AUTH_SEED], bump)]
    pub economy_authority: SystemAccount<'info>,
    #[account(mut, constraint = market.authority == economy_authority.key() @ EconError::NotOurMarket)]
    pub market: Account<'info, PmMarket>,
    pub pm_amm_program: Program<'info, PmAmm>,
}

#[derive(Accounts)]
pub struct MarkUnresolved<'info> {
    #[account(mut)]
    pub econ_market: Account<'info, EconMarket>,
}

#[error_code]
pub enum EconError {
    #[msg("Trading has not closed yet")]
    TradingStillOpen,
    #[msg("Resolution deadline has passed")]
    PastDeadline,
    #[msg("Deadline has not passed")]
    DeadlineNotPassed,
    #[msg("Market is not open")]
    NotOpen,
    #[msg("Signer is not the configured attester")]
    NotAttester,
    #[msg("Economy record does not match this market")]
    WrongMarket,
    #[msg("Market authority is not this program's PDA")]
    NotOurMarket,
    #[msg("Comparator must be 0 (BELOW) or 1 (ABOVE)")]
    BadComparator,
    #[msg("Country must be a 2-letter uppercase ISO code")]
    BadCountry,
    #[msg("Text field empty or too long")]
    BadText,
    #[msg("Source/evidence must be an https URL of at most 96 characters")]
    BadSource,
    #[msg("decimals must be 0..=6")]
    BadDecimals,
    #[msg("Opening price must be 1%..99%")]
    BadOpenPrice,
    #[msg("Trading close must be 2 minutes to 120 days from now")]
    BadClose,
    #[msg("Resolution deadline must be after close and within 90 days of it")]
    BadDeadline,
    #[msg("Markets must use Canopy test-USDC as collateral")]
    WrongCollateral,
}

impl From<RuleError> for EconError {
    fn from(e: RuleError) -> Self {
        match e {
            RuleError::TradingStillOpen => EconError::TradingStillOpen,
            RuleError::PastDeadline => EconError::PastDeadline,
        }
    }
}
