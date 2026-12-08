//! Economic-data resolution rule, free of Anchor types so it can be unit-tested natively.
//!
//! A market is about one official figure (country, indicator, reference period, source) and a threshold.
//! Both share the market's `decimals` (e.g. 2 → 15.25% is stored as 1525).
//!
//! The attester may submit the published figure only when:
//!   1. trading has closed (now >= close_ts), and
//!   2. the resolution deadline has not passed (now <= resolve_deadline).
//! Outcome: BELOW → YES iff value < threshold; ABOVE → YES iff value > threshold (equality → NO).
//! If no figure is attested by the deadline, anyone can flag the market UNRESOLVED.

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
pub struct EconParams {
    pub comparator: Comparator,
    pub threshold: i64,
    pub close_ts: i64,
    pub resolve_deadline: i64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum RuleError {
    TradingStillOpen,
    PastDeadline,
}

/// Decide the outcome for an attested figure at time `now`. Returns `true` if YES wins.
pub fn evaluate(p: &EconParams, value: i64, now: i64) -> Result<bool, RuleError> {
    if now < p.close_ts {
        return Err(RuleError::TradingStillOpen);
    }
    if now > p.resolve_deadline {
        return Err(RuleError::PastDeadline);
    }
    Ok(match p.comparator {
        Comparator::Below => value < p.threshold,
        Comparator::Above => value > p.threshold,
    })
}

pub fn deadline_passed(p: &EconParams, now: i64) -> bool {
    now > p.resolve_deadline
}

#[cfg(test)]
mod tests {
    use super::*;

    fn params(c: Comparator) -> EconParams {
        EconParams { comparator: c, threshold: 1525, close_ts: 1_000, resolve_deadline: 2_000 }
    }

    #[test]
    fn above_yes_when_figure_exceeds_threshold() {
        assert_eq!(evaluate(&params(Comparator::Above), 1526, 1_500), Ok(true));
    }
    #[test]
    fn above_no_when_figure_below_threshold() {
        assert_eq!(evaluate(&params(Comparator::Above), 1400, 1_500), Ok(false));
    }
    #[test]
    fn equality_pays_no_both_ways() {
        assert_eq!(evaluate(&params(Comparator::Above), 1525, 1_500), Ok(false));
        assert_eq!(evaluate(&params(Comparator::Below), 1525, 1_500), Ok(false));
    }
    #[test]
    fn below_yes_when_figure_under_threshold() {
        assert_eq!(evaluate(&params(Comparator::Below), 1524, 1_500), Ok(true));
    }
    #[test]
    fn cannot_attest_while_trading_open() {
        assert_eq!(evaluate(&params(Comparator::Above), 9999, 999), Err(RuleError::TradingStillOpen));
    }
    #[test]
    fn window_edges_inclusive() {
        assert!(evaluate(&params(Comparator::Above), 1, 1_000).is_ok());
        assert!(evaluate(&params(Comparator::Above), 1, 2_000).is_ok());
    }
    #[test]
    fn cannot_attest_after_deadline() {
        assert_eq!(evaluate(&params(Comparator::Above), 9999, 2_001), Err(RuleError::PastDeadline));
    }
    #[test]
    fn unresolved_only_after_deadline() {
        assert!(!deadline_passed(&params(Comparator::Above), 2_000));
        assert!(deadline_passed(&params(Comparator::Above), 2_001));
    }
    #[test]
    fn negative_figures_supported() {
        // e.g. deflation: -0.30% → -30 with 2 decimals
        let p = EconParams { comparator: Comparator::Below, threshold: 0, close_ts: 0, resolve_deadline: 10 };
        assert_eq!(evaluate(&p, -30, 5), Ok(true));
    }
}
