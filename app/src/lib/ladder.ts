import { toNum, type CoverMarket } from "@/lib/canopy";

/**
 * Smart Cover ladder: several existing binary markets on the same feed, same direction and (near) the same expiry,
 * at stepped strikes. Bought together, a bigger move makes more rungs pay. Pure composition: no pm-AMM change.
 */
export const LADDER_EXPIRY_TOLERANCE_SECS = 15 * 60;

/** Rungs ordered from the closest strike to spot (pays first) to the furthest (pays only on the biggest move). */
export function findLadder(markets: CoverMarket[], feedKey: string, comparator: 0 | 1, now: number): CoverMarket[] {
  const open = markets.filter((m) => m.feed?.key === feedKey && m.comparator === comparator && m.status === "OPEN" && m.expiry > now + 60);
  let best: CoverMarket[] = [];
  for (const anchor of open) {
    const group = open.filter((m) => Math.abs(m.expiry - anchor.expiry) <= LADDER_EXPIRY_TOLERANCE_SECS);
    // One rung per strike level (strikes within 0.1% count as the same level; keep the earliest-listed).
    const rungs: CoverMarket[] = [];
    for (const m of group) {
      const s = toNum(m.strike, m.expo);
      if (!rungs.some((r) => Math.abs(toNum(r.strike, r.expo) - s) / s < 0.001)) rungs.push(m);
    }
    if (rungs.length > best.length || (rungs.length === best.length && rungs.length > 0 && rungs[0].expiry < best[0].expiry)) best = rungs;
  }
  if (best.length < 2) return [];
  // BELOW: highest strike pays first. ABOVE: lowest strike pays first.
  return best.sort((a, b) => (comparator === 0 ? 1 : -1) * (toNum(b.strike, b.expo) - toNum(a.strike, a.expo)));
}

export interface Band { label: string; from: number | null; to: number | null; payoutRaw: bigint }

/**
 * Payout bands at expiry for rungs ordered as findLadder returns them, given YES tokens per rung.
 * A price exactly at a strike pays NO for that rung (same rule as the on-chain resolver).
 */
export function payoutBands(rungs: CoverMarket[], yesRaw: bigint[], comparator: 0 | 1): Band[] {
  const strikes = rungs.map((r) => toNum(r.strike, r.expo));
  const bands: Band[] = [];
  let cum = 0n;
  const word = comparator === 0 ? "below" : "above";
  bands.push({ label: `${comparator === 0 ? "at or above" : "at or below"} ${fmt(strikes[0])}`, from: null, to: strikes[0], payoutRaw: 0n });
  for (let i = 0; i < rungs.length; i++) {
    cum += yesRaw[i] ?? 0n;
    const next = strikes[i + 1];
    bands.push({
      label: next === undefined ? `${word} ${fmt(strikes[i])}` : `${word} ${fmt(strikes[i])} but not ${word} ${fmt(next)}`,
      from: strikes[i], to: next ?? null, payoutRaw: cum,
    });
  }
  return bands;
}

/** Total payout at a given expiry price. */
export function ladderPayoutAt(price: number, rungs: CoverMarket[], yesRaw: bigint[], comparator: 0 | 1): bigint {
  return rungs.reduce((sum, r, i) => {
    const s = toNum(r.strike, r.expo);
    const hit = comparator === 0 ? price < s : price > s;
    return hit ? sum + (yesRaw[i] ?? 0n) : sum;
  }, 0n);
}

const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: n < 10 ? 5 : 3 });
