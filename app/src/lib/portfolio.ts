// Portfolio reads: balances from the wallet's token accounts, cost basis and history from its own parsed transactions.
// Nothing is estimated except the clearly labelled "indicative mark" in the UI.
import { Connection, PublicKey, type ParsedTransactionWithMeta, type TokenBalance } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { CFG, PM, pdasFromMarket, type CoverMarket } from "./canopy";
import { POOL_PROGRAM } from "./pool";

export type Leg = { market: CoverMarket; side: "YES" | "NO" };
export interface HistoryItem {
  sig: string; time: number | null; kind: "Buy YES" | "Buy NO" | "Claim" | "Pool deposit" | "Pool withdraw" | "Other";
  market?: CoverMarket; usdc: bigint; // + received, − paid (collateral delta for this wallet)
  tokens: bigint; // side tokens gained (+) or burned (−)
}

/** mint → raw balance for every SPL token account the wallet owns (one RPC call). */
export async function walletBalances(conn: Connection, owner: PublicKey): Promise<Map<string, bigint>> {
  const r = await conn.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_PROGRAM_ID });
  const out = new Map<string, bigint>();
  for (const a of r.value) {
    const info = (a.account.data as { parsed: { info: { mint: string; tokenAmount: { amount: string } } } }).parsed.info;
    out.set(info.mint, (out.get(info.mint) ?? 0n) + BigInt(info.tokenAmount.amount));
  }
  return out;
}

export function mintIndex(markets: CoverMarket[]) {
  const idx = new Map<string, Leg>();
  for (const m of markets) {
    const p = pdasFromMarket(m.pmMarket);
    idx.set(p.yesMint.toBase58(), { market: m, side: "YES" });
    idx.set(p.noMint.toBase58(), { market: m, side: "NO" });
  }
  return idx;
}

function deltas(tx: ParsedTransactionWithMeta, owner: string) {
  const d = new Map<string, bigint>();
  const add = (list: TokenBalance[] | null | undefined, sign: bigint) => {
    for (const b of list ?? []) if (b.owner === owner) d.set(b.mint, (d.get(b.mint) ?? 0n) + sign * BigInt(b.uiTokenAmount.amount));
  };
  add(tx.meta?.postTokenBalances, 1n);
  add(tx.meta?.preTokenBalances, -1n);
  return d;
}

/** The wallet's recent transactions that touch the pm-AMM or the pool program, classified from its own balance changes. */
export async function walletHistory(conn: Connection, owner: PublicKey, markets: CoverMarket[], limit = 60,
  onProgress?: (items: HistoryItem[]) => void): Promise<HistoryItem[]> {
  const sigs = (await conn.getSignaturesForAddress(owner, { limit }, "confirmed")).filter((s) => !s.err);
  const idx = mintIndex(markets);
  const usdcMint = CFG.collateralMint ?? "";
  const me = owner.toBase58();
  const found: (HistoryItem | null)[] = new Array(sigs.length).fill(null);
  const emit = () => onProgress?.(found.filter((x): x is HistoryItem => !!x));
  // Single-transaction requests, 3 at a time: the public devnet RPC throttles batched getParsedTransactions.
  let next = 0;
  const worker = async () => {
    while (next < sigs.length) {
      const k = next++;
      const s = sigs[k];
      let tx: ParsedTransactionWithMeta | null = null;
      for (let attempt = 0; attempt < 3 && !tx; attempt++) {
        try { tx = await conn.getParsedTransaction(s.signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" }); }
        catch { await new Promise((r) => setTimeout(r, 800 * (attempt + 1))); }
      }
      if (!tx) continue;
      const progs = tx.transaction.message.instructions.map((x) => x.programId.toBase58());
      const pm = progs.includes(PM.toBase58()), pool = progs.includes(POOL_PROGRAM.toBase58());
      if (!pm && !pool) continue;
      const d = deltas(tx, me);
      const usdc = d.get(usdcMint) ?? 0n;
      let leg: Leg | undefined; let tokens = 0n;
      for (const [mint, v] of d) { const l = idx.get(mint); if (l && v !== 0n) { if (!leg || (v > 0n && tokens <= 0n)) { leg = l; tokens = v; } } }
      let kind: HistoryItem["kind"] = "Other";
      if (pool && !pm) kind = usdc < 0n ? "Pool deposit" : usdc > 0n ? "Pool withdraw" : "Other";
      else if (leg && tokens > 0n && usdc < 0n) kind = leg.side === "YES" ? "Buy YES" : "Buy NO";
      else if (usdc > 0n && leg) kind = "Claim";
      found[k] = { sig: s.signature, time: s.blockTime ?? null, kind, market: leg?.market, usdc, tokens };
      emit();
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return found.filter((x): x is HistoryItem => !!x);
}
