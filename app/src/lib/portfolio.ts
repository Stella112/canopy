// Portfolio reads: balances from the wallet's token accounts, cost basis and history from its own parsed transactions.
// Nothing is estimated except the clearly labelled "indicative mark" in the UI.
import { Connection, PublicKey, type ParsedTransactionWithMeta, type TokenBalance } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { CFG, PM, pdasFromMarket, type CoverMarket } from "./canopy";
import { POOL_PROGRAM } from "./pool";

export type Leg = { market: CoverMarket; side: "YES" | "NO" };
export interface HistoryItem {
  sig: string; time: number | null; kind: "Buy YES" | "Buy NO" | "Sell YES" | "Sell NO" | "Claim" | "Pool deposit" | "Pool withdraw" | "Other";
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
  // Classified transactions never change, so cache them per wallet in this browser (key: signature).
  const ck = `canopy-hist-v3-${me}`; // v2: sales (swap + redeem_pair) are "Sell", not "Claim"
  type Cached = { kind: HistoryItem["kind"]; market?: string; usdc: string; tokens: string } | null;
  let cache: Record<string, Cached> = {};
  try { cache = JSON.parse((typeof localStorage !== "undefined" && localStorage.getItem(ck)) || "{}"); } catch { cache = {}; }
  const byAddr = new Map(markets.map((m) => [m.address.toBase58(), m]));
  const save = () => { try { localStorage.setItem(ck, JSON.stringify(cache)); } catch { /* storage full or unavailable */ } };
  const emit = () => onProgress?.(found.filter((x): x is HistoryItem => !!x));
  // Single-transaction requests, 2 at a time: the public devnet RPC throttles batched getParsedTransactions.
  let next = 0;
  const worker = async () => {
    while (next < sigs.length) {
      const k = next++;
      const s = sigs[k];
      if (s.signature in cache) {
        const c = cache[s.signature];
        if (c) found[k] = { sig: s.signature, time: s.blockTime ?? null, kind: c.kind, market: c.market ? byAddr.get(c.market) : undefined, usdc: BigInt(c.usdc), tokens: BigInt(c.tokens) };
        emit(); continue;
      }
      let tx: ParsedTransactionWithMeta | null = null;
      for (let attempt = 0; attempt < 5 && !tx; attempt++) {
        try { tx = await conn.getParsedTransaction(s.signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" }); } catch { /* throttled */ }
        if (!tx) await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      }
      if (!tx) continue; // not cached: retried on the next load
      const progs = tx.transaction.message.instructions.map((x) => x.programId.toBase58());
      const pm = progs.includes(PM.toBase58()), pool = progs.includes(POOL_PROGRAM.toBase58());
      if (!pm && !pool) { cache[s.signature] = null; save(); continue; }
      const d = deltas(tx, me);
      const usdc = d.get(usdcMint) ?? 0n;
      let leg: Leg | undefined; let tokens = 0n;
      for (const [mint, v] of d) { const l = idx.get(mint); if (l && v !== 0n) { if (!leg || (v > 0n && tokens <= 0n)) { leg = l; tokens = v; } } }
      let kind: HistoryItem["kind"] = "Other";
      if (pool && !pm) kind = usdc < 0n ? "Pool deposit" : usdc > 0n ? "Pool withdraw" : "Other";
      else if (leg && tokens > 0n && usdc < 0n) kind = leg.side === "YES" ? "Buy YES" : "Buy NO";
      else if (usdc > 0n && leg && (tx.meta?.logMessages ?? []).some((l) => l.includes("Instruction: RedeemPair"))) {
        // A sale: the side sold is the one whose balance fell most (the swap leaves a little dust on the other side).
        for (const [mint, v] of d) { const l = idx.get(mint); if (l && v < tokens) { leg = l; tokens = v; } }
        kind = leg.side === "YES" ? "Sell YES" : "Sell NO";
      }
      else if (usdc > 0n && leg) kind = "Claim";
      found[k] = { sig: s.signature, time: s.blockTime ?? null, kind, market: leg?.market, usdc, tokens };
      // Don't cache a pm-AMM tx whose market isn't in the list yet (e.g. created after the list loaded).
      if (!(pm && !leg)) { cache[s.signature] = { kind, market: leg?.market.address.toBase58(), usdc: usdc.toString(), tokens: tokens.toString() }; save(); }
      emit();
    }
  };
  await Promise.all([worker(), worker()]);
  return found.filter((x): x is HistoryItem => !!x);
}
