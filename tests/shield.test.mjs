// Canopy Shield: ML-DSA-65 receipts verify, and any tampering or an unknown key is rejected.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ml_dsa65 } from "../app/node_modules/@noble/post-quantum/ml-dsa.js";
import { createCanopy } from "../sdk/dist/index.mjs";

const receipts = JSON.parse(readFileSync(new URL("../app/public/shield/receipts.json", import.meta.url)));
const c = createCanopy();
const clone = (x) => JSON.parse(JSON.stringify(x));

test("published receipts verify against the trusted key", () => {
  assert.ok(receipts.length >= 3);
  for (const r of receipts) assert.equal(c.verifyReceipt(r).ok, true, r.body.market);
});
test("changing the published figure fails", () => {
  const r = clone(receipts[0]); r.body.publishedValue = "3.4%";
  const v = c.verifyReceipt(r); assert.equal(v.ok, false);
  assert.equal(v.checks.find((x) => x.name.startsWith("ML-DSA")).pass, false);
});
test("flipping the outcome fails", () => {
  const r = clone(receipts[2]); r.body.outcome = r.body.outcome === "YES" ? "NO" : "YES";
  assert.equal(c.verifyReceipt(r).ok, false);
});
test("changing the settlement tx fails", () => {
  const r = clone(receipts[1]); r.body.settlementTx = r.body.settlementTx.replace(/^./, "X");
  assert.equal(c.verifyReceipt(r).ok, false);
});
test("one flipped signature byte fails", () => {
  const r = clone(receipts[0]); r.signature = (r.signature[0] === "0" ? "1" : "0") + r.signature.slice(1);
  assert.equal(c.verifyReceipt(r).ok, false);
});
test("a valid signature from an unknown key is rejected", () => {
  const k = ml_dsa65.keygen();
  const r = clone(receipts[0]);
  r.signature = Buffer.from(ml_dsa65.sign(new TextEncoder().encode(JSON.stringify(r.body)), k.secretKey)).toString("hex");
  r.keyId = "00".repeat(16);
  const v = c.verifyReceipt(r); assert.equal(v.ok, false);
  assert.equal(v.checks.find((x) => x.name.startsWith("Signed by")).pass, false);
});
test("wrong network is rejected", () => {
  const r = clone(receipts[0]); r.body.network = "solana-mainnet";
  assert.equal(c.verifyReceipt(r).ok, false);
});
