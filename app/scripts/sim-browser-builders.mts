// Simulates the browser's create_user_market and deposit builders (app/src/lib/canopy.ts) against devnet.
// Usage (from app/): npx tsx scripts/sim-browser-builders.mts <creatorPubkey> <existingUserMarket>
import { Connection, PublicKey } from "@solana/web3.js";
import { FEEDS, RPC_URL, buildCreateUserMarketTx, buildDepositTx, fetchPythPrice } from "@/lib/canopy";

const [creatorArg, marketArg] = process.argv.slice(2);
const conn = new Connection(RPC_URL, "confirmed");
const creator = new PublicKey(creatorArg);
const feed = FEEDS.find((f) => f.key === "SOL")!;
const px = (await fetchPythPrice(conn, feed))!;
async function sim(label: string, tx: import("@solana/web3.js").Transaction) {
  tx.feePayer = creator; tx.recentBlockhash = (await conn.getLatestBlockhash()).blockhash;
  const r = await conn.simulateTransaction(tx);
  console.log(label, r.value.err ? "ERR " + JSON.stringify(r.value.err) : "OK", "units", r.value.unitsConsumed);
  for (const l of (r.value.logs ?? []).filter((l) => /COVER created|Error|failed/.test(l))) console.log("   |", l);
}
const ok = buildCreateUserMarketTx(creator, { feed, comparator: 0, strike: px.price, expo: px.expo, endTs: Math.floor(Date.now() / 1000) + 3600, initialPriceBps: 5000 });
await sim("create (valid)", ok.tx);
const bad = buildCreateUserMarketTx(creator, { feed, comparator: 0, strike: px.price, expo: px.expo + 1, endTs: Math.floor(Date.now() / 1000) + 3600, initialPriceBps: 5000 });
await sim("create (wrong exponent, expect ExponentMismatch)", bad.tx);
const early = buildCreateUserMarketTx(creator, { feed, comparator: 0, strike: px.price, expo: px.expo, endTs: Math.floor(Date.now() / 1000) + 30, initialPriceBps: 5000 });
await sim("create (expiry in 30s, expect BadExpiry)", early.tx);
await sim("deposit 10 test-USDC into existing user market", buildDepositTx(creator, new PublicKey(marketArg), 10_000_000n));
