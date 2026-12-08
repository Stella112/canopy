// Payoff maths (final expansion §3). Run: node --test tests/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { perpPnlAt, coverPnlAt } from "../app/src/lib/payoff.ts";

test("gold example: $2,000 long at 3,800, premium 18, pays 100 below 3,700, expiry 3,600", () => {
  const p = { side: "L", size: 2000 / 3800, entry: 3800, liq: null, strike: 3700, comparator: 0, premium: 18, payout: 100 };
  const unprotected = perpPnlAt(p, 3600);
  const protectedPnl = unprotected + coverPnlAt(p, 3600);
  assert.equal(unprotected.toFixed(2), "-105.26");
  assert.equal(protectedPnl.toFixed(2), "-23.26");
});

test("cover does not pay when the condition is false: only the premium is lost", () => {
  const p = { side: "L", size: 2000 / 3800, entry: 3800, liq: null, strike: 3700, comparator: 0, premium: 18, payout: 100 };
  assert.equal(coverPnlAt(p, 3750), -18);
});
