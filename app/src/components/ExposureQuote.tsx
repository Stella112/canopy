"use client";
import { useEffect, useState } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import { fmtUsdc, pdasFromMarket, type CoverMarket, type Quote } from "@/lib/canopy";
import { quoteForPayout } from "@/lib/sizing";

/** Shows the payout a user's exposure needs and what the pm-AMM charges for it right now (simulated buy, not a formula). */
export function ExposureQuote({ m, lossUsd, onPay }: { m: CoverMarket; lossUsd: number; onPay: (payUsdc: number) => void }) {
  const { connection } = useConnection();
  const [q, setQ] = useState<Quote | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const target = BigInt(Math.round(lossUsd * 1e6));
  useEffect(() => {
    setQ(null); setErr(null);
    if (target <= 0n) return;
    const t = setTimeout(() => {
      quoteForPayout(connection, pdasFromMarket(m.pmMarket), target).then(setQ).catch((e) => setErr(e instanceof Error ? e.message : String(e)));
    }, 500);
    return () => clearTimeout(t);
  }, [connection, m.pmMarket.toBase58(), target]); // eslint-disable-line react-hooks/exhaustive-deps

  if (target <= 0n) return null;
  return (
    <div className="rounded-lg bg-canopy-50 p-3 text-sm" aria-live="polite">
      <p>To be paid about <span className="font-semibold tabular-nums">{fmtUsdc(target)} test-USDC</span> if this happens:</p>
      {!q && !err && <p className="text-stone-500">Asking the pm-AMM for a live price…</p>}
      {err && <p role="alert" className="text-red-800">Couldn&apos;t size it: {err}</p>}
      {q && (
        <>
          <p className="mt-1">Cost now: <span className="font-semibold tabular-nums">{fmtUsdc(q.payRaw)} test-USDC</span> for <span className="tabular-nums">{fmtUsdc(q.yesOutRaw)}</span> YES (each pays 1 if the condition is true at expiry).</p>
          <p className="mt-1 text-xs text-stone-500">Live quote: a simulation of this exact buy on the devnet pm-AMM, including slippage. It moves as others trade; your own buy is re-quoted before you sign.</p>
          <button onClick={() => onPay(Number(q.payRaw) / 1e6)} className="mt-2 rounded-lg px-3 py-1.5 text-sm ring-1 ring-canopy-600 text-canopy-700 hover:bg-white">Use this amount</button>
        </>
      )}
    </div>
  );
}
