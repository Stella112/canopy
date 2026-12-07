//! Pool accounting and state rules, free of Anchor types so they can be unit-tested natively.
//!
//! Accounting uses the pool's *tracked* USDC (`pool.usdc`), never the raw token balance, so a direct
//! transfer ("donation") into the vault cannot change the share price.
//! Rounding always favours the pool (floor on both mint and redeem), so remaining members are never diluted.

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum PoolState {
    /// Only USDC in the vault. Deposits and withdrawals allowed.
    Idle = 0,
    /// A purchase is proposed and being voted on. Deposits/withdrawals frozen (shares are the vote weights).
    Proposed = 1,
    /// The vault holds an outcome position. Frozen until the market settles and the pool claims.
    Holding = 2,
}

impl PoolState {
    pub fn from_u8(v: u8) -> Option<Self> {
        match v {
            0 => Some(Self::Idle),
            1 => Some(Self::Proposed),
            2 => Some(Self::Holding),
            _ => None,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum MathError {
    ZeroAmount,
    Overflow,
    InsufficientShares,
    EmptyPool,
    NotIdle,
}

/// Shares minted for a deposit. First deposit: 1 share per base unit.
pub fn shares_for_deposit(amount: u64, total_shares: u64, pool_usdc: u64) -> Result<u64, MathError> {
    if amount == 0 {
        return Err(MathError::ZeroAmount);
    }
    if total_shares == 0 || pool_usdc == 0 {
        // Empty pool (or a pool whose USDC was entirely spent and lost): start fresh at 1:1.
        // If shares exist but USDC is 0, new money must not be captured by old shares, so the caller
        // only allows this path when total_shares == 0 (see `can_deposit`).
        return Ok(amount);
    }
    let s = (amount as u128) * (total_shares as u128) / (pool_usdc as u128);
    if s == 0 {
        return Err(MathError::ZeroAmount);
    }
    u64::try_from(s).map_err(|_| MathError::Overflow)
}

/// USDC paid out for burning `shares`.
pub fn usdc_for_shares(shares: u64, total_shares: u64, pool_usdc: u64) -> Result<u64, MathError> {
    if shares == 0 {
        return Err(MathError::ZeroAmount);
    }
    if total_shares == 0 {
        return Err(MathError::EmptyPool);
    }
    if shares > total_shares {
        return Err(MathError::InsufficientShares);
    }
    let a = (shares as u128) * (pool_usdc as u128) / (total_shares as u128);
    u64::try_from(a).map_err(|_| MathError::Overflow)
}

/// Approval passes when YES-weight is strictly greater than `threshold_bps` of all shares.
pub fn threshold_met(yes_shares: u64, total_shares: u64, threshold_bps: u16) -> bool {
    total_shares > 0 && (yes_shares as u128) * 10_000 > (total_shares as u128) * (threshold_bps as u128)
}

/// Deposits: only while Idle, and not into a pool whose shares are backed by 0 USDC.
pub fn can_deposit(state: PoolState, total_shares: u64, pool_usdc: u64) -> Result<(), MathError> {
    if state != PoolState::Idle {
        return Err(MathError::NotIdle);
    }
    if total_shares > 0 && pool_usdc == 0 {
        return Err(MathError::EmptyPool);
    }
    Ok(())
}

/// Withdrawals: only while Idle (never while a purchase is pending or a position is held).
pub fn can_withdraw(state: PoolState) -> Result<(), MathError> {
    if state == PoolState::Idle {
        Ok(())
    } else {
        Err(MathError::NotIdle)
    }
}

/// A member may vote once per proposal. `last_voted` stores the last proposal id voted on (0 = never).
pub fn can_vote(state: PoolState, proposal_id: u64, member_last_voted: u64, member_shares: u64) -> bool {
    state == PoolState::Proposed && proposal_id != 0 && member_last_voted != proposal_id && member_shares > 0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn first_deposit_is_one_to_one() {
        assert_eq!(shares_for_deposit(100_000_000, 0, 0), Ok(100_000_000));
    }

    #[test]
    fn later_deposit_is_pro_rata() {
        // pool: 100 USDC, 100 shares; it gained 50 USDC → 150 USDC. Deposit 30 → 20 shares.
        assert_eq!(shares_for_deposit(30_000_000, 100_000_000, 150_000_000), Ok(20_000_000));
    }

    #[test]
    fn deposit_rounds_down_in_pools_favour() {
        // 10 base units at 3 USDC per share-unit ratio → 3.33 → 3
        assert_eq!(shares_for_deposit(10, 1, 3), Ok(3));
        // dust that would mint 0 shares is rejected (no free donation, no zero-share member)
        assert_eq!(shares_for_deposit(1, 1, 3), Err(MathError::ZeroAmount));
    }

    #[test]
    fn withdraw_pro_rata_two_members() {
        // A deposits 60, B deposits 40 (1:1). Pool wins: 100 → 180 USDC.
        let total = 100_000_000;
        let usdc = 180_000_000;
        let a = usdc_for_shares(60_000_000, total, usdc).unwrap();
        let b = usdc_for_shares(40_000_000, total - 60_000_000, usdc - a).unwrap();
        assert_eq!(a, 108_000_000);
        assert_eq!(b, 72_000_000);
        assert_eq!(a + b, usdc);
    }

    #[test]
    fn withdraw_rounding_never_overpays() {
        // 3 members of 1 share each, 10 units of USDC: payouts 3,3,4 (floor, last gets remainder)
        let mut total = 3u64;
        let mut usdc = 10u64;
        let mut paid = 0;
        for _ in 0..3 {
            let p = usdc_for_shares(1, total, usdc).unwrap();
            total -= 1;
            usdc -= p;
            paid += p;
        }
        assert_eq!(paid, 10);
        assert_eq!(usdc, 0);
    }

    #[test]
    fn withdraw_more_than_owned_rejected() {
        assert_eq!(usdc_for_shares(11, 10, 100), Err(MathError::InsufficientShares));
        assert_eq!(usdc_for_shares(0, 10, 100), Err(MathError::ZeroAmount));
        assert_eq!(usdc_for_shares(1, 0, 100), Err(MathError::EmptyPool));
    }

    #[test]
    fn losing_position_pays_zero_without_panic() {
        assert_eq!(usdc_for_shares(50, 100, 0), Ok(0));
    }

    #[test]
    fn threshold_is_strictly_greater() {
        assert!(!threshold_met(50, 100, 5000)); // exactly 50% does not pass a 50% threshold
        assert!(threshold_met(51, 100, 5000));
        assert!(threshold_met(100, 100, 9999));
        assert!(!threshold_met(0, 0, 0)); // empty pool never passes
    }

    #[test]
    fn no_deposit_or_withdraw_while_proposed_or_holding() {
        for s in [PoolState::Proposed, PoolState::Holding] {
            assert_eq!(can_deposit(s, 10, 10), Err(MathError::NotIdle));
            assert_eq!(can_withdraw(s), Err(MathError::NotIdle));
        }
        assert_eq!(can_deposit(PoolState::Idle, 10, 10), Ok(()));
        assert_eq!(can_withdraw(PoolState::Idle), Ok(()));
    }

    #[test]
    fn no_deposit_into_shares_backed_by_nothing() {
        assert_eq!(can_deposit(PoolState::Idle, 10, 0), Err(MathError::EmptyPool));
        assert_eq!(can_deposit(PoolState::Idle, 0, 0), Ok(()));
    }

    #[test]
    fn double_vote_rejected() {
        assert!(can_vote(PoolState::Proposed, 7, 0, 10));
        assert!(!can_vote(PoolState::Proposed, 7, 7, 10)); // already voted on #7
        assert!(can_vote(PoolState::Proposed, 8, 7, 10)); // new proposal → may vote again
        assert!(!can_vote(PoolState::Idle, 7, 0, 10));
        assert!(!can_vote(PoolState::Proposed, 7, 0, 0)); // zero-share member
    }

    #[test]
    fn donation_does_not_change_share_price() {
        // tracked usdc stays 100 even if someone sends 1_000 directly to the vault token account
        let tracked = 100_000_000;
        assert_eq!(shares_for_deposit(10_000_000, 100_000_000, tracked), Ok(10_000_000));
    }
}
