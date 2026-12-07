// Unit test: perp + cover payoff at expiry (run: npx tsx scripts/test-payoff.mts)
import assert from "node:assert/strict";
import { coverPnlAt, perpPnlAt, payoffSeries } from "../src/lib/payoff";
const long = { side: "L" as const, size: 10, entry: 60, liq: 50, strike: 55, comparator: 0 as const, premium: 10, payout: 40 };
assert.equal(perpPnlAt(long, 70), 100);
assert.equal(perpPnlAt(long, 52), -80);
assert.equal(perpPnlAt(long, 40), -100, "past liquidation: capped at loss at liq");
assert.equal(coverPnlAt(long, 56), -10, "above strike: premium lost");
assert.equal(coverPnlAt(long, 55), -10, "at strike pays NO");
assert.equal(coverPnlAt(long, 54), 30, "below strike: payout - premium");
const short = { ...long, side: "S" as const, liq: 70, strike: 65, comparator: 1 as const };
assert.equal(perpPnlAt(short, 50), 100);
assert.equal(perpPnlAt(short, 80), -100);
assert.equal(coverPnlAt(short, 66), 30);
const s = payoffSeries(long, 40, 80, 5);
assert.deepEqual(s.map((p) => [p.x, p.without, p.withCover]), [[40, -100, -70], [50, -100, -70], [60, 0, -10], [70, 100, 90], [80, 200, 190]]);
console.log("payoff tests: all passed");
