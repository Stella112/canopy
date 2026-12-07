"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Badge } from "@/components/Badge";
import { DemoWalletButton } from "@/components/DemoWalletButton";
import { countdown } from "@/components/useCanopy";
import { PublicKey } from "@solana/web3.js";
import { CFG, buildBuyYesTx, explorerTx, fmtPrice, fmtUsdc, pdasFromMarket, quoteBuyYes, type CoverMarket, type Quote } from "@/lib/canopy";
import { payoutBands } from "@/lib/ladder";

/**
 * Smart Cover ladder: one plan over several binary markets at stepped strikes. Each rung's quote is the live AMM
 * simulation of its own buy transaction; the wallet signs all rung transactions in one approval.
 */
export function LadderPanel({ rungs, comparator, now }: { rungs: CoverMarket[]; comparator: 0 | 1; now: number }) {
  const { connection } = useConnection();
  const { publicKey, signAllTransactions } = useWallet();
  const [budget, setBudget] = useState("30");
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [state, setState] = useState<{ kind: "idle" | "quoting" | "signing" | "sending" | "done" | "error"; msg?: string }>({ kind: "idle" });
  const [sigs, setSigs] = useState<{ sig: string; ok: boolean }[]>([]);
  const budgetRaw = (() => { const v = Number(budget); return Number.isFinite(v) && v > 0 ? BigInt(Math.round(v * 1e6)) : 0n; })();
  const perRung = rungs.length ? budgetRaw / BigInt(rungs.length) : 0n;
  const key = rungs.map((r) => r.address.toBase58()).join(",");

  useEffect(() => {
    setQuotes(null);
    if (perRung < 1_000n) return;
    const t = setTimeout(async () => {
      setState({ kind: "quoting" });
      try {
        const qs: Quote[] = [];
        // Quote from Canopy's quote wallet (funded with test-USDC) so quotes work before your wallet is funded;
        // the AMM state is the same for any buyer, and the buy still enforces minOut on-chain.
        const qw = new PublicKey(CFG.quoteWallet);
        for (const r of rungs) qs.push(await quoteBuyYes(connection, qw, pdasFromMarket(r.pmMarket), perRung));
        setQuotes(qs); setState({ kind: "idle" });
      } catch (e) { setState({ kind: "error", msg: e instanceof Error ? e.message : String(e) }); }
    }, 400);
    return () => clearTimeout(t);
  }, [connection, perRung, key]); // eslint-disable-line react-hooks/exhaustive-deps

  const bands = useMemo(() => (quotes ? payoutBands(rungs, quotes.map((q) => q.yesOutRaw), comparator) : null), [quotes, rungs, comparator]);

  async function buyAll() {
    if (!publicKey || !signAllTransactions || !quotes) return;
    try {
      setState({ kind: "signing" }); setSigs([]);
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
      const txs = rungs.map((r, i) => {
        const tx = buildBuyYesTx(publicKey, pdasFromMarket(r.pmMarket), quotes[i].payRaw, quotes[i].minOut);
        tx.feePayer = publicKey; tx.recentBlockhash = blockhash; return tx;
      });
      const signed = await signAllTransactions(txs);
      setState({ kind: "sending" });
      const out: { sig: string; ok: boolean }[] = [];
      for (const s of signed) {
        const sig = await connection.sendRawTransaction(s.serialize());
        const conf = await connection.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
        out.push({ sig, ok: !conf.value.err });
        setSigs([...out]);
      }
      const failed = out.filter((o) => !o.ok).length;
      setState(failed ? { kind: "error", msg: `${failed} of ${out.length} rung transactions failed on-chain — see the links below.` } : { kind: "done" });
    } catch (e) { setState({ kind: "error", msg: e instanceof Error ? e.message : String(e) }); }
  }

  const busy = state.kind === "quoting" || state.kind === "signing" || state.kind === "sending";
  const total = quotes?.reduce((s, q) => s + q.yesOutRaw, 0n) ?? 0n;
  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2"><Badge kind="LIVE (devnet)" /><span className="text-stone-500">{rungs.length} markets · expire in {countdown(rungs[0].expiry - now)}</span></div>
      <p className="text-stone-600">A ladder buys cover at several price levels at once. A small move pays the first rung; a bigger move pays more rungs. Each rung is its own pm-AMM market and settles independently from Pyth.</p>
      <ul className="space-y-1">
        {rungs.map((r, i) => (
          <li key={r.address.toBase58()} className="flex justify-between gap-2 rounded-lg bg-stone-50 px-3 py-1.5">
            <span>Rung {i + 1}: pays if {comparator === 0 ? "below" : "above"} <span className="tabular-nums">{fmtPrice(r.strike, r.expo)}</span> <Link className="text-canopy-700 underline" href={`/market/${r.address.toBase58()}`}>details</Link></span>
            <span className="tabular-nums text-stone-600">{quotes?.[i] ? `${fmtUsdc(quotes[i].yesOutRaw)} YES` : "…"}</span>
          </li>
        ))}
      </ul>
      {!publicKey ? (
        <div className="space-y-2 rounded-lg bg-stone-100 p-3 text-stone-600"><p>Connect a wallet (Devnet) to quote the ladder — or try with no install:</p><DemoWalletButton /></div>
      ) : (
        <>
          <label className="block font-medium">Total budget (test-USDC), split evenly across rungs
            <input inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" />
          </label>
          {state.kind === "quoting" && <p className="text-stone-500">Getting live quotes from each pm-AMM market…</p>}
          {bands && (
            <div className="rounded-lg bg-canopy-50 p-3" aria-live="polite">
              <p className="font-medium">What the ladder pays at expiry</p>
              <table className="mt-1 w-full text-left">
                <tbody>
                  {bands.map((b) => (
                    <tr key={b.label} className="border-t border-canopy-600/10"><td className="py-1 pr-2">Price {b.label}</td><td className="py-1 text-right font-semibold tabular-nums">{fmtUsdc(b.payoutRaw)} test-USDC</td></tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-xs text-stone-600">You pay {fmtUsdc(perRung * BigInt(rungs.length))} test-USDC in total for up to {fmtUsdc(total)} of payout. Amounts are live AMM quotes incl. slippage.</p>
            </div>
          )}
          <button onClick={buyAll} disabled={!quotes || busy} className="w-full rounded-lg bg-canopy-600 px-4 py-2.5 font-medium text-white hover:bg-canopy-700 disabled:cursor-not-allowed disabled:opacity-50">
            {state.kind === "signing" ? "Approve in wallet…" : state.kind === "sending" ? `Confirming ${sigs.length + 1} of ${rungs.length}…` : `Buy the ladder (${rungs.length} transactions, one approval)`}
          </button>
        </>
      )}
      {sigs.length > 0 && (
        <ul className="space-y-1 rounded-lg bg-canopy-50 p-3 text-canopy-700 ring-1 ring-canopy-600/20">
          {state.kind === "done" && <li className="font-medium">Ladder bought.</li>}
          {sigs.map((s, i) => <li key={s.sig}>Rung {i + 1}: {s.ok ? "" : "FAILED · "}<a className="underline" href={explorerTx(s.sig)} target="_blank" rel="noreferrer">{s.sig.slice(0, 8)}…</a></li>)}
        </ul>
      )}
      {state.kind === "error" && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{state.msg}</p>}
    </div>
  );
}
