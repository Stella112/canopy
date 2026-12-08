import { Buffer } from "buffer";
import { Connection, PublicKey } from "@solana/web3.js";
import devnet from "@/config/devnet.json";
import { PM, bs58encode, pdasFromMarket, quoteBuy } from "@/lib/canopy";

/** pm-AMM LpPosition account discriminator (idls/pm_amm.json accounts[LpPosition]). Layout: disc 8 | owner 32 | market 32 | shares u128 | collateral_deposited u64 … */
const LP_DISC = Buffer.from([105, 241, 37, 200, 224, 2, 252, 90]);
const CANOPY_ADMIN = (devnet as { admin: string }).admin;

export interface LpSplit { canopyRaw: bigint; otherRaw: bigint; otherLps: number; canopyLp: boolean }
export interface TradeStats { trades: number; volumeRaw: bigint; txScanned: number }
export interface PriceImpact { smallPerDollar: number; largePerDollar: number; impactPct: number; largeRaw: bigint }

/** Liquidity deposited per LP, split into Canopy's admin seed and everyone else (read from pm-AMM LpPosition accounts). */
export async function fetchLpSplit(conn: Connection, market: PublicKey): Promise<LpSplit> {
  const accs = await conn.getProgramAccounts(PM, {
    filters: [{ memcmp: { offset: 0, bytes: bs58encode(LP_DISC) } }, { memcmp: { offset: 40, bytes: market.toBase58() } }],
  });
  const out: LpSplit = { canopyRaw: 0n, otherRaw: 0n, otherLps: 0, canopyLp: false };
  for (const a of accs) {
    const d = Buffer.from(a.account.data);
    const owner = new PublicKey(d.subarray(8, 40)).toBase58();
    const deposited = d.readBigUInt64LE(8 + 32 + 32 + 16);
    if (owner === CANOPY_ADMIN) { out.canopyRaw += deposited; out.canopyLp = true; }
    else { out.otherRaw += deposited; out.otherLps += 1; }
  }
  return out;
}

/** Trades = transactions that ran SwapYesNo on this market; volume = collateral moved into/out of the vault by those transactions. */
export async function fetchTradeStats(conn: Connection, market: PublicKey, limit = 100): Promise<TradeStats> {
  const vault = pdasFromMarket(market).vault.toBase58();
  const sigs = (await conn.getSignaturesForAddress(market, { limit }, "confirmed")).filter((s) => !s.err).map((s) => s.signature);
  let trades = 0, volumeRaw = 0n;
  for (let i = 0; i < sigs.length; i += 25) {
    const txs = await conn.getParsedTransactions(sigs.slice(i, i + 25), { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
    for (const t of txs) {
      if (!t?.meta || !(t.meta.logMessages ?? []).some((l) => l.includes("Instruction: SwapYesNo"))) continue;
      trades += 1;
      const keys = t.transaction.message.accountKeys.map((k) => k.pubkey.toBase58());
      const amt = (arr: typeof t.meta.preTokenBalances) => BigInt(arr?.find((b) => keys[b.accountIndex] === vault)?.uiTokenAmount.amount ?? "0");
      const delta = amt(t.meta.postTokenBalances) - amt(t.meta.preTokenBalances);
      volumeRaw += delta < 0n ? -delta : delta;
    }
  }
  return { trades, volumeRaw, txScanned: sigs.length };
}

/** Price impact of a YES buy: the AMM's simulated premium per $1 of payout for 1 vs `largeRaw` test-USDC. No funds move.
 *  Simulated as Canopy's admin wallet (it holds test-USDC, so the simulation does not fail on balance). */
export async function fetchPriceImpact(conn: Connection, market: PublicKey, largeRaw = 100_000_000n): Promise<PriceImpact> {
  const p = pdasFromMarket(market);
  const who = new PublicKey(CANOPY_ADMIN);
  const small = await quoteBuy(conn, who, p, "YES", 1_000_000n);
  const large = await quoteBuy(conn, who, p, "YES", largeRaw);
  return { smallPerDollar: small.pricePerDollar, largePerDollar: large.pricePerDollar, impactPct: (large.pricePerDollar / small.pricePerDollar - 1) * 100, largeRaw };
}

