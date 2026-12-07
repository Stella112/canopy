//! Resolution rule (SPEC D8), kept free of Anchor/Pyth types so it can be unit-tested natively.
//!
//! A price observation resolves a market only if ALL hold:
//!   1. verification level is Full,
//!   2. expiry <= publish_time <= expiry + window_secs,
//!   3. price > 0,
//!   4. conf / price <= max_conf_bps / 10_000.
//! Outcome: BELOW → YES iff price < strike; ABOVE → YES iff price > strike (equality → NO).
//! Strike and price share the feed's exponent (checked by the caller).

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Comparator {
    Below = 0,
    Above = 1,
}

impl Comparator {
    pub fn from_u8(v: u8) -> Option<Self> {
        match v {
            0 => Some(Self::Below),
            1 => Some(Self::Above),
            _ => None,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct RuleParams {
    pub comparator: Comparator,
    pub strike: i64,
    pub expiry: i64,
    pub window_secs: i64,
    pub max_conf_bps: u64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Observation {
    pub price: i64,
    pub conf: u64,
    pub publish_time: i64,
    pub fully_verified: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum RuleError {
    NotFullyVerified,
    TooEarly,
    TooLate,
    NonPositivePrice,
    ConfidenceTooWide,
}

/// Returns Ok(true) if YES wins, Ok(false) if NO wins, Err if this observation may not resolve the market.
pub fn evaluate(p: &RuleParams, o: &Observation) -> Result<bool, RuleError> {
    if !o.fully_verified {
        return Err(RuleError::NotFullyVerified);
    }
    if o.publish_time < p.expiry {
        return Err(RuleError::TooEarly);
    }
    if o.publish_time > p.expiry.saturating_add(p.window_secs) {
        return Err(RuleError::TooLate);
    }
    if o.price <= 0 {
        return Err(RuleError::NonPositivePrice);
    }
    if (o.conf as u128) * 10_000 > (o.price as u128) * (p.max_conf_bps as u128) {
        return Err(RuleError::ConfidenceTooWide);
    }
    Ok(match p.comparator {
        Comparator::Below => o.price < p.strike,
        Comparator::Above => o.price > p.strike,
    })
}

/// True once the resolution window has closed (used to flag UNRESOLVED).
pub fn window_closed(p: &RuleParams, now: i64) -> bool {
    now > p.expiry.saturating_add(p.window_secs)
}

#[cfg(test)]
mod tests {
    use super::*;

    const P: RuleParams = RuleParams {
        comparator: Comparator::Below,
        strike: 6_000_000_000, // $60.00000000 at expo -8
        expiry: 1_000,
        window_secs: 120,
        max_conf_bps: 50, // 0.5%
    };
    fn obs(price: i64, conf: u64, t: i64) -> Observation {
        Observation { price, conf, publish_time: t, fully_verified: true }
    }

    #[test]
    fn below_yes_and_no() {
        assert_eq!(evaluate(&P, &obs(5_900_000_000, 1_000_000, 1_000)), Ok(true));
        assert_eq!(evaluate(&P, &obs(6_100_000_000, 1_000_000, 1_000)), Ok(false));
    }

    #[test]
    fn above_yes_and_no() {
        let p = RuleParams { comparator: Comparator::Above, ..P };
        assert_eq!(evaluate(&p, &obs(6_100_000_000, 1_000_000, 1_010)), Ok(true));
        assert_eq!(evaluate(&p, &obs(5_900_000_000, 1_000_000, 1_010)), Ok(false));
    }

    #[test]
    fn equality_resolves_no_both_ways() {
        assert_eq!(evaluate(&P, &obs(P.strike, 0, 1_000)), Ok(false));
        let p = RuleParams { comparator: Comparator::Above, ..P };
        assert_eq!(evaluate(&p, &obs(P.strike, 0, 1_000)), Ok(false));
    }

    #[test]
    fn stale_update_before_expiry_rejected() {
        assert_eq!(evaluate(&P, &obs(5_900_000_000, 0, 999)), Err(RuleError::TooEarly));
    }

    #[test]
    fn window_edges() {
        assert!(evaluate(&P, &obs(5_900_000_000, 0, 1_000)).is_ok()); // == expiry
        assert!(evaluate(&P, &obs(5_900_000_000, 0, 1_120)).is_ok()); // == expiry + window
        assert_eq!(evaluate(&P, &obs(5_900_000_000, 0, 1_121)), Err(RuleError::TooLate));
    }

    #[test]
    fn low_confidence_rejected() {
        // 0.5% of 60.00 = 0.30 → conf 30_000_000 allowed, 30_000_001 rejected
        assert!(evaluate(&P, &obs(6_000_000_000, 30_000_000, 1_000)).is_ok());
        assert_eq!(
            evaluate(&P, &obs(6_000_000_000, 30_000_001, 1_000)),
            Err(RuleError::ConfidenceTooWide)
        );
    }

    #[test]
    fn partial_verification_rejected() {
        let o = Observation { fully_verified: false, ..obs(5_900_000_000, 0, 1_000) };
        assert_eq!(evaluate(&P, &o), Err(RuleError::NotFullyVerified));
    }

    #[test]
    fn non_positive_price_rejected() {
        assert_eq!(evaluate(&P, &obs(0, 0, 1_000)), Err(RuleError::NonPositivePrice));
        assert_eq!(evaluate(&P, &obs(-5, 0, 1_000)), Err(RuleError::NonPositivePrice));
    }

    #[test]
    fn unresolved_flag_only_after_window() {
        assert!(!window_closed(&P, 1_120));
        assert!(window_closed(&P, 1_121));
    }

    #[test]
    fn comparator_decoding() {
        assert_eq!(Comparator::from_u8(0), Some(Comparator::Below));
        assert_eq!(Comparator::from_u8(1), Some(Comparator::Above));
        assert_eq!(Comparator::from_u8(2), None);
    }
}
