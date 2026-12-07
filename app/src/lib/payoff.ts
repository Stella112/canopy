/**
 * Result at expiry of a perp position, with and without a Cover purchase. Pure maths on the user's numbers plus the
 * live AMM quote (YES tokens received for the premium). Simplification, stated in the UI: if the expiry price is past
 * the liquidation price, the perp loss is capped at the loss at liquidation (the position is gone, the margin lost).
 */
export interface PayoffInput {
  side: "L" | "S";
  size: number; // units of the asset
  entry: number;
  liq: number | null;
  strike: number;
  comparator: 0 | 1; // 0 = pays if price < strike, 1 = pays if price > strike
  premium: number; // test-USDC paid for the cover
  payout: number; // test-USDC paid if the cover condition is true (YES tokens received)
}

export function perpPnlAt(p: PayoffInput, x: number): number {
  const dir = p.side === "L" ? 1 : -1;
  const liquidated = p.liq != null && (p.side === "L" ? x <= p.liq : x >= p.liq);
  const at = liquidated ? (p.liq as number) : x;
  return dir * (at - p.entry) * p.size;
}

export function coverPnlAt(p: PayoffInput, x: number): number {
  const pays = p.comparator === 0 ? x < p.strike : x > p.strike;
  return (pays ? p.payout : 0) - p.premium;
}

export interface PayoffPoint { x: number; without: number; withCover: number }

export function payoffSeries(p: PayoffInput, lo: number, hi: number, n = 121): PayoffPoint[] {
  const pts: PayoffPoint[] = [];
  for (let i = 0; i < n; i++) {
    const x = lo + ((hi - lo) * i) / (n - 1);
    const without = perpPnlAt(p, x);
    pts.push({ x, without, withCover: without + coverPnlAt(p, x) });
  }
  return pts;
}

/** Price range that shows spot, entry, strike and liquidation with some margin. */
export function payoffRange(values: number[]): [number, number] {
  const v = values.filter((n) => Number.isFinite(n) && n > 0);
  const min = Math.min(...v), max = Math.max(...v);
  const pad = Math.max((max - min) * 0.35, max * 0.03);
  return [Math.max(0, min - pad), max + pad];
}
