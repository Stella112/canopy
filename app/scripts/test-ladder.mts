// Unit test: ladder grouping, ordering and payout bands (run: npx tsx scripts/test-ladder.mts)
import assert from "node:assert/strict";
import { PublicKey, Keypair } from "@solana/web3.js";
import { findLadder, ladderPayoutAt, payoutBands } from "../src/lib/ladder";
import { FEEDS, type CoverMarket } from "../src/lib/canopy";
const sol = FEEDS.find((f) => f.key === "SOL")!;
const mk = (strike: number, expiry: number, cmp: 0 | 1 = 0, status = "OPEN"): CoverMarket =>
  ({ address: Keypair.generate().publicKey, pmMarket: Keypair.generate().publicKey, feed: sol, comparator: cmp, strike: BigInt(Math.round(strike * 1e8)), expo: -8, expiry, status } as unknown as CoverMarket);
const now = 1_000_000, T = now + 3600;
const ms = [mk(57.6, T + 60), mk(58.8, T), mk(56.4, T + 120), mk(58.81, T + 30) /* same level as 58.8 */, mk(50, T + 5 * 3600) /* other expiry */, mk(55, T, 1) /* ABOVE */, mk(54, T, 0, "RESOLVED")];
const rungs = findLadder(ms, "SOL", 0, now);
assert.deepEqual(rungs.map((r) => Number(r.strike) / 1e8), [58.8, 57.6, 56.4], "BELOW rungs: highest strike first, deduped, same expiry, OPEN only");
const yes = [10_000_000n, 20_000_000n, 40_000_000n];
assert.equal(ladderPayoutAt(59, rungs, yes, 0), 0n);
assert.equal(ladderPayoutAt(Number(rungs[0].strike) * 1e-8, rungs, yes, 0), 0n, "price equal to strike pays NO");
assert.equal(ladderPayoutAt(58, rungs, yes, 0), 10_000_000n);
assert.equal(ladderPayoutAt(57, rungs, yes, 0), 30_000_000n);
assert.equal(ladderPayoutAt(50, rungs, yes, 0), 70_000_000n);
const bands = payoutBands(rungs, yes, 0);
assert.deepEqual(bands.map((b) => b.payoutRaw), [0n, 10_000_000n, 30_000_000n, 70_000_000n]);
assert.equal(findLadder([mk(58, T)], "SOL", 0, now).length, 0, "one market is not a ladder");
const up = findLadder([mk(60, T, 1), mk(62, T, 1), mk(61, T, 1)], "SOL", 1, now);
assert.deepEqual(up.map((r) => Number(r.strike) / 1e8), [60, 61, 62], "ABOVE rungs: lowest strike first");
console.log("ladder tests: all passed", bands.map((b) => `${b.label} -> ${Number(b.payoutRaw) / 1e6}`));
