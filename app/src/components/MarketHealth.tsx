"use client";
import { useEffect, useState } from "react";
import { useConnection } from "@solana/wallet-adapter-react";
import type { PublicKey } from "@solana/web3.js";
import { fmtUsdc } from "@/lib/canopy";
import { fetchLpSplit, fetchPriceImpact, fetchTradeStats, type LpSplit, type PriceImpact, type TradeStats } from "@/lib/health";

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Market health from devnet, read now: who provided liquidity, real trades and volume, and the AMM's own price impact. */
export function MarketHealth({ pmMarket, open }: { pmMarket: PublicKey; open: boolean }) {
  const { connection } = useConnection();
  const [lp, setLp] = useState<LpSplit | null>(null);
  const [tr, setTr] = useState<TradeStats | null>(null);
  const [pi, setPi] = useState<PriceImpact | null>(null);
  const [errs, setErrs] = useState<string[]>([]);
  const key = pmMarket.toBase58();
  useEffect(() => {
    const fail = (what: string) => (e: unknown) => setErrs((x) => [...x, `${what}: ${msg(e)}`]);
    fetchLpSplit(connection, pmMarket).then(setLp).catch(fail("liquidity"));
    fetchTradeStats(connection, pmMarket).then(setTr).catch(fail("trades"));
    if (open) fetchPriceImpact(connection, pmMarket).then(setPi).catch(fail("price impact"));
  }, [connection, key, open]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = lp ? lp.canopyRaw + lp.otherRaw : 0n;
  const seedPct = lp && total > 0n ? Number((lp.canopyRaw * 1000n) / total) / 10 : null;
  return (
    <div className="rounded-lg bg-white p-4 text-sm ring-1 ring-stone-200">
      <h2 className="font-semibold">Market health</h2>
      <div className="mt-2 grid grid-cols-2 gap-3">
        <div>
          <p className="text-stone-500">Liquidity deposited</p>
          <p className="text-lg font-semibold tabular-nums">{lp ? fmtUsdc(total) : "…"} <span className="text-xs font-normal text-stone-500">test-USDC</span></p>
          {lp && <p className="text-xs text-stone-600">Canopy seed {fmtUsdc(lp.canopyRaw)}{seedPct !== null ? ` (${seedPct}%)` : ""} · other LPs {fmtUsdc(lp.otherRaw)} ({lp.otherLps})</p>}
        </div>
        <div>
          <p className="text-stone-500">Trades{tr && tr.txScanned >= 100 ? " (last 100 txs)" : ""}</p>
          <p className="text-lg font-semibold tabular-nums">{tr ? tr.trades : "…"}</p>
          {tr && <p className="text-xs text-stone-600">Volume {fmtUsdc(tr.volumeRaw)} test-USDC</p>}
        </div>
        {open && (
          <div className="col-span-2">
            <p className="text-stone-500">Price impact (buy YES)</p>
            {pi ? (
              <p className="text-xs text-stone-700">
                1 test-USDC: {(pi.smallPerDollar * 100).toFixed(1)}¢ per $1 payout · {fmtUsdc(pi.largeRaw)} test-USDC: {(pi.largePerDollar * 100).toFixed(1)}¢ ·{" "}
                <span className="font-semibold">{pi.impactPct >= 0 ? "+" : ""}{pi.impactPct.toFixed(1)}% impact</span>
              </p>
            ) : <p className="text-xs text-stone-500">Asking the pm-AMM…</p>}
          </div>
        )}
      </div>
      {errs.map((e) => <p key={e} className="mt-1 text-xs text-red-700">Could not load {e}</p>)}
      <p className="mt-2 text-xs text-stone-500">
        Read from devnet now. Liquidity comes from pm-AMM LP accounts; &quot;Canopy seed&quot; is Canopy&apos;s admin wallet, which takes the other
        side of buys and is expected to lose on average at 0% fees. Trades are transactions that swapped on this market; volume is the
        test-USDC they moved in or out of the vault. Price impact is a simulated buy; no funds move.
      </p>
    </div>
  );
}
