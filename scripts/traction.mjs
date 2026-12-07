// Real devnet activity on Canopy's pm-AMM markets, read from chain (no estimates).
// For every Canopy Cover market: fetch all transactions touching its pm-AMM market account and classify the
// pm-AMM instructions they contain (top level and CPI): mint_pair (buy leg; amount = test-USDC in), swap_yes_no,
// deposit_liquidity, claim_winnings. Wallet = transaction fee payer. Team wallets are listed separately.
// Usage: node scripts/traction.mjs   (RPC_URL optional)
import bs58 from "bs58";
import { connection, fetchCoverMarkets, PM, disc, CFG, sleep } from "./lib/canopy.mjs";

const TEAM = {
  [CFG.admin ?? "8VBN39V6ytLC3z6YBu5s5GyqRP3oxULSY7uBKyAQigYg"]: "admin/keeper/quote wallet",
  AXhBTLrrbcyQEQokSsUbQD2GRJh1GfHPGssbcr4pTx3o: "test buyer / pool member A",
  DxRivZHeKvzGjC1aQcCQE2FTMP5tyjnEQHmrfoqyVPTb: "test pool member B / user-market creator",
  "4nrqCZ2XmvkUrKrQV6kX8gEWFC6U22HqPMEce4WVfGKu": "faucet",
};
const KIND = Object.fromEntries(["mint_pair", "swap_yes_no", "deposit_liquidity", "claim_winnings", "initialize_market", "resolve_market"].map((n) => [bs58.encode(disc(n)), n]));
const conn = connection();
const markets = await fetchCoverMarkets(conn);
const counts = {}; let volume = 0n; const wallets = new Map(); const buyers = new Set(); let txs = 0;
for (const m of markets) {
  let before;
  const sigs = [];
  for (;;) { const page = await conn.getSignaturesForAddress(m.pmMarket, { before, limit: 1000 }); sigs.push(...page); if (page.length < 1000) break; before = page.at(-1).signature; }
  for (const s of sigs) {
    if (s.err) continue;
    const tx = await conn.getTransaction(s.signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
    if (!tx) continue;
    txs++;
    const keys = tx.transaction.message.getAccountKeys({ accountKeysFromLookups: tx.meta.loadedAddresses });
    const payer = keys.get(0).toBase58();
    const ixs = [...tx.transaction.message.compiledInstructions.map((i) => ({ p: i.programIdIndex, d: Buffer.from(i.data) })),
      ...(tx.meta.innerInstructions ?? []).flatMap((x) => x.instructions.map((i) => ({ p: i.programIdIndex, d: Buffer.from(bs58.decode(i.data)) })))];
    for (const i of ixs) {
      if (!keys.get(i.p).equals(PM)) continue;
      const k = KIND[bs58.encode(i.d.subarray(0, 8))] ?? "other";
      counts[k] = (counts[k] ?? 0) + 1;
      if (k === "mint_pair") { volume += i.d.readBigUInt64LE(8); buyers.add(payer); }
    }
    wallets.set(payer, (wallets.get(payer) ?? 0) + 1);
    await sleep(60);
  }
}
const team = [...wallets.keys()].filter((w) => TEAM[w]);
const other = [...wallets.keys()].filter((w) => !TEAM[w]);
console.log(JSON.stringify({
  at: new Date().toISOString(), coverMarkets: markets.length,
  byStatus: markets.reduce((a, m) => ((a[m.statusName] = (a[m.statusName] ?? 0) + 1), a), {}),
  transactions: txs, pmAmmInstructions: counts, buyVolumeTestUsdc: Number(volume) / 1e6,
  distinctFeePayers: wallets.size, teamWallets: team.map((w) => `${w} (${TEAM[w]}): ${wallets.get(w)} tx`),
  otherWallets: other.map((w) => `${w}: ${wallets.get(w)} tx`), distinctBuyers: buyers.size,
  feesGenerated: "0 (this pm-AMM deployment charges 0% fees)",
}, null, 2));
