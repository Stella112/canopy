"use client";
import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { buildSellTx, explorerTx, fmtUsdc, pdasFromMarket, quoteSell, tokenBalance, userAtas, type CoverMarket, type SellQuote, type Side } from "@/lib/canopy";

/** Early exit before settlement: swap part of the side you hold into the other side, then redeem pairs for test-USDC. */
export function SellPanel({ m, refreshKey = 0, onSold }: { m: CoverMarket; refreshKey?: number; onSold?: () => void }) {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const p = pdasFromMarket(m.pmMarket);
  const [bal, setBal] = useState<{ yes: bigint; no: bigint } | null>(null);
  const [side, setSide] = useState<Side>("YES");
  const [pct, setPct] = useState(100);
  const [q, setQ] = useState<SellQuote | null>(null);
  const [st, setSt] = useState<{ busy?: boolean; quoting?: boolean; sig?: string; got?: bigint; err?: string }>({});
  const [bump, setBump] = useState(0);

  useEffect(() => {
    if (!publicKey) return;
    const a = userAtas(publicKey, p);
    Promise.all([tokenBalance(connection, a.yes), tokenBalance(connection, a.no)]).then(([yes, no]) => {
      setBal({ yes, no });
      if (yes < 10_000n && no >= 10_000n) setSide("NO");
    }).catch(() => setBal({ yes: 0n, no: 0n }));
  }, [connection, publicKey?.toBase58(), m.pmMarket.toBase58(), refreshKey, bump]); // eslint-disable-line react-hooks/exhaustive-deps

  const held = bal ? (side === "YES" ? bal.yes : bal.no) : 0n;
  const tokens = (held * BigInt(pct)) / 100n;

  useEffect(() => {
    setQ(null);
    if (!publicKey || tokens < 10_000n) return;
    let live = true;
    setSt((s) => ({ ...s, quoting: true, err: undefined }));
    const t = setTimeout(() => {
      quoteSell(connection, publicKey, p, side, tokens)
        .then((r) => { if (live) { setQ(r); setSt((s) => ({ ...s, quoting: false })); } })
        .catch((e) => { if (live) setSt({ err: e instanceof Error ? e.message : String(e) }); });
    }, 400);
    return () => { live = false; clearTimeout(t); };
  }, [connection, publicKey?.toBase58(), side, tokens.toString()]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!publicKey || !bal || (bal.yes < 10_000n && bal.no < 10_000n)) return null;

  async function sell() {
    if (!publicKey || !signTransaction || !q) return;
    try {
      setSt({ busy: true });
      const a = userAtas(publicKey, p);
      const before = await tokenBalance(connection, a.collateral).catch(() => 0n);
      const tx = buildSellTx(publicKey, p, side, q.swapIn, q.minSwapOut, q.pairs);
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      tx.feePayer = publicKey; tx.recentBlockhash = blockhash;
      const sig = await connection.sendRawTransaction((await signTransaction(tx)).serialize());
      const c = await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
      if (c.value.err) throw new Error(`Sell failed on-chain: ${JSON.stringify(c.value.err)} (${sig})`);
      const after = await tokenBalance(connection, a.collateral);
      setSt({ sig, got: after - before });
      setBump((n) => n + 1); onSold?.();
    } catch (e) { setSt({ err: e instanceof Error ? e.message : String(e) }); }
  }

  return (
    <section aria-labelledby="sell-h" className="space-y-2 text-sm">
      <h3 id="sell-h" className="font-medium">Sell before settlement</h3>
      <div className="flex gap-2" role="radiogroup" aria-label="Side to sell">
        {(["YES", "NO"] as const).map((s) => (
          <button key={s} type="button" role="radio" aria-checked={side === s} disabled={(s === "YES" ? bal.yes : bal.no) < 10_000n} onClick={() => setSide(s)}
            className={`flex-1 rounded-lg border px-3 py-1.5 disabled:opacity-40 ${side === s ? "border-canopy-600 bg-canopy-50 font-medium" : "border-stone-300"}`}>
            {s} · {fmtUsdc(s === "YES" ? bal.yes : bal.no)}
          </button>
        ))}
      </div>
      <label className="block">Amount: {pct}% ({fmtUsdc(tokens)} {side})
        <input type="range" min={10} max={100} step={10} value={pct} onChange={(e) => setPct(Number(e.target.value))} className="w-full accent-canopy-600" />
      </label>
      <p className="tabular-nums" aria-live="polite">
        {st.quoting ? "Asking the pm-AMM for a live sale price…" : q ? <>You receive about <strong>{fmtUsdc(q.proceedsRaw)} test-USDC</strong> ({(q.pricePerToken * 100).toFixed(1)}¢ per token, live AMM quote incl. slippage; at least this amount or the sale fails).</> : null}
      </p>
      {side === "YES" && <p className="rounded-lg bg-amber-50 p-2 text-amber-900">Selling YES reduces or removes your cover: if the condition happens later, sold tokens pay nothing.</p>}
      <button type="button" onClick={sell} disabled={!q || st.busy || st.quoting}
        className="w-full rounded-lg border border-stone-800 px-4 py-2 font-medium hover:bg-stone-50 disabled:opacity-50">
        {st.busy ? "Approve in wallet…" : `Sell ${side}`}
      </button>
      {st.sig && <p className="text-canopy-700">Sold for {fmtUsdc(st.got ?? 0n)} test-USDC. <a className="underline" href={explorerTx(st.sig)} target="_blank" rel="noreferrer">Transaction {st.sig.slice(0, 8)}…</a></p>}
      {st.err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{st.err}</p>}
      <p className="text-xs text-stone-500">How it works: part of your {side} is swapped on the pm-AMM into the other side, then equal YES + NO are redeemed for test-USDC. About 1% can remain as a small YES + NO balance (the slippage floor); it still pays at settlement or can be sold again.</p>
    </section>
  );
}
