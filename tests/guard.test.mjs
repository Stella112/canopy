// Guard pure-logic tests. Run: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { encodePriceWatch, encodeMarketWatch, decodePayload, distanceBps, priceState, marketState, shouldAlert } from "../keeper/guardRules.mjs";

test("price watch round-trips and fits Telegram's 64-char [A-Za-z0-9_-] rule", () => {
  const s = encodePriceWatch({ feed: "SOL", side: "L", liq: 55.2, distBps: 500 });
  assert.equal(s, "p_SOL_L_55d2_500");
  assert.ok(s.length <= 64 && /^[A-Za-z0-9_-]+$/.test(s));
  assert.deepEqual(decodePayload(s), { kind: "price", feed: "SOL", side: "L", liq: 55.2, distBps: 500 });
  assert.deepEqual(decodePayload(encodePriceWatch({ feed: "BTC", side: "S", liq: 46312, distBps: 25 })), { kind: "price", feed: "BTC", side: "S", liq: 46312, distBps: 25 });
});

test("market watch round-trips with a real 44-char address", () => {
  const a = "AVubmhL6yKWRhX2RTk4SDJjzZZ358nJmyjfqYsh98v2R";
  const s = encodeMarketWatch(a);
  assert.ok(s.length <= 64);
  assert.deepEqual(decodePayload(s), { kind: "market", market: a });
});

test("encoder rejects bad input; decoder rejects junk", () => {
  assert.throws(() => encodePriceWatch({ feed: "SOL", side: "X", liq: 1, distBps: 500 }));
  assert.throws(() => encodePriceWatch({ feed: "SOL", side: "L", liq: 0, distBps: 500 }));
  assert.throws(() => encodePriceWatch({ feed: "SOL", side: "L", liq: 50, distBps: 5 }));
  assert.throws(() => encodePriceWatch({ feed: "sol", side: "L", liq: 50, distBps: 500 }));
  for (const bad of ["", "p_SOL_L_55.2_500", "p_SOL_L_55d2_9", "p_SOL_L_55d2_99999", "m_0OIl", "x".repeat(65), "hello", null]) assert.equal(decodePayload(bad), null, String(bad));
});

test("distance is measured in the direction that hurts", () => {
  assert.equal(distanceBps("L", 100, 95), 500);   // long: 5% above liq
  assert.equal(distanceBps("L", 90, 95), -556);   // long: through liq
  assert.equal(distanceBps("S", 100, 105), 500);  // short: liq 5% above
  assert.equal(distanceBps("S", 110, 105), -455);
});

test("price state boundaries", () => {
  assert.equal(priceState("L", 100, 95, 500), "NEAR");      // exactly at the distance → NEAR
  assert.equal(priceState("L", 100, 94.9, 500), "FAR");
  assert.equal(priceState("L", 95, 95, 500), "BREACHED");   // at liq
  assert.equal(priceState("S", 105, 105, 500), "BREACHED");
  assert.equal(priceState("S", 101, 105, 500), "NEAR");
});

test("market state", () => {
  const m = { statusName: "OPEN", expiry: 1000, yesWon: false };
  assert.equal(marketState(m, 0), "OPEN");
  assert.equal(marketState(m, 500), "EXPIRING");
  assert.equal(marketState(m, 1000), "EXPIRED");
  assert.equal(marketState({ ...m, statusName: "RESOLVED", yesWon: true }, 2000), "SETTLED_YES");
  assert.equal(marketState({ ...m, statusName: "ADMIN_RESOLVED", yesWon: false }, 2000), "SETTLED_NO");
  assert.equal(marketState({ ...m, statusName: "UNRESOLVED" }, 2000), "UNRESOLVED");
});

test("alerts fire on transitions only; first look is quiet when nothing is wrong", () => {
  assert.equal(shouldAlert(null, "FAR"), false);
  assert.equal(shouldAlert(null, "OPEN"), false);
  assert.equal(shouldAlert(null, "NEAR"), true);
  assert.equal(shouldAlert("FAR", "FAR"), false);
  assert.equal(shouldAlert("FAR", "NEAR"), true);
  assert.equal(shouldAlert("NEAR", "BREACHED"), true);
  assert.equal(shouldAlert("EXPIRING", "SETTLED_YES"), true);
});
