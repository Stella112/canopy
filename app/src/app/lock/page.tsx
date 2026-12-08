"use client";
import { useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { GeoGate } from "@/components/GeoGate";
import { usePhoenixMarkets, usePhoenixStats } from "@/components/usePhoenix";
import { LOCK_SYMBOLS, phoenixMarketUrl } from "@/lib/phoenix";
import { hedgePlan } from "@/lib/hedge";

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
const EXAMPLES: Record<string, string> = {
  WTIOIL: "Fuel bill: oil is a proxy for diesel/petrol cost (it does not track Nigerian pump prices).",
  SOL: "Holding SOL or running a SOL-denominated treasury.", BTC: "Holding BTC.", GOLD: "Gold-linked savings or costs.",
  EURUSD: "Paying or earning in euros.",
};

/** Lock (T3): hedge calculator + read-only Phoenix market view + link out. No orders are placed by Canopy (T5 is approval-gated). */
export default function LockPage() {
  const { markets, error } = usePhoenixMarkets(LOCK_SYMBOLS);
  const [symbol, setSymbol] = useState("WTIOIL");
  useEffect(() => { const q = new URLSearchParams(window.location.search).get("symbol"); if (q && LOCK_SYMBOLS.includes(q)) setSymbol(q); }, []);
  const { stats, error: sErr } = usePhoenixStats(symbol);
  const [exposure, setExposure] = useState("1000");
  const [hurts, setHurts] = useState<"rises" | "falls">("rises");
  const [ratio, setRatio] = useState("50");
  const [lev, setLev] = useState("2");
  const m = markets?.find((x) => x.symbol === symbol);
  const maxLev = m?.maxLeverage ?? 1;
  const plan = stats && m ? hedgePlan({ exposureUsd: Number(exposure), hurtsWhen: hurts, hedgeRatioPct: Number(ratio), markPrice: stats.mark_price, leverage: Math.min(Number(lev), maxLev), takerFee: m.takerFee }) : null;

  return (
    <div className="grid gap-6 md:grid-cols-5">
      <section className="space-y-5 md:col-span-3">
        <div>
          <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-semibold">Lock</h1><Badge kind="LIVE (mainnet data)">Phoenix data: LIVE (mainnet, read-only)</Badge><Badge kind="ROADMAP">Order placement: ROADMAP</Badge></div>
          <p className="mt-1 text-stone-600">Size a perpetual-futures hedge against a price that hurts you. Canopy calculates; you place the trade yourself on Phoenix.</p>
        </div>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Phoenix data unavailable: {error}</p>}
        <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex flex-wrap gap-2">
            {LOCK_SYMBOLS.map((s) => (
              <button key={s} onClick={() => setSymbol(s)} aria-pressed={symbol === s} className={`rounded-full px-3 py-1 text-sm ring-1 ${symbol === s ? "bg-canopy-600 text-white ring-canopy-600" : "bg-white ring-stone-300"}`}>
                {markets?.find((x) => x.symbol === s)?.name ?? s}
              </button>
            ))}
          </div>
          <p className="text-sm text-stone-600">{EXAMPLES[symbol]}</p>
          <label className="block text-sm">How much money is exposed (USD)?
            <input inputMode="decimal" value={exposure} onChange={(e) => setExposure(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" />
          </label>
          <div className="flex flex-wrap gap-2">
            {(["rises", "falls"] as const).map((h) => (
              <button key={h} onClick={() => setHurts(h)} aria-pressed={hurts === h} className={`rounded-lg px-3 py-1.5 text-sm ring-1 ${hurts === h ? "bg-canopy-600 text-white ring-canopy-600" : "bg-white ring-stone-300"}`}>It hurts me when the price {h}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <label>Hedge how much? (%)<input inputMode="decimal" value={ratio} onChange={(e) => setRatio(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" /></label>
            <label>Leverage (max {maxLev}×)<input inputMode="decimal" value={lev} onChange={(e) => setLev(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" /></label>
          </div>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="font-semibold">Your hedge</h2>
          {!plan && <p className="mt-2 text-sm text-stone-500">{sErr ? `Price unavailable: ${sErr}` : "Enter an amount to see the hedge."}</p>}
          {plan && stats && m && (
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <dt className="text-stone-500">Position</dt><dd className="font-semibold">{plan.side} {m.symbol} perp</dd>
              <dt className="text-stone-500">Size</dt><dd className="tabular-nums">{plan.sizeUnits.toLocaleString("en-US", { maximumSignificantDigits: 5 })} {m.symbol} ≈ {usd(plan.notionalUsd)}</dd>
              <dt className="text-stone-500">Margin at {Math.min(Number(lev), maxLev)}×</dt><dd className="tabular-nums">{usd(plan.marginUsd)}</dd>
              <dt className="text-stone-500">Taker fee to open ({(m.takerFee * 100).toFixed(4)}%)</dt><dd className="tabular-nums">{usd(plan.openFeeUsd)}</dd>
              <dt className="text-stone-500">Phoenix mark price</dt><dd className="tabular-nums">{stats.mark_price} <span className="text-xs text-stone-400">({new Date(stats.timestamp).toLocaleTimeString()})</span></dd>
            </dl>
          )}
          <p className="mt-3 text-xs text-stone-500">Funding is paid or received every {m?.fundingIntervalSeconds ? m.fundingIntervalSeconds / 3600 : "?"}h and is not included — Phoenix&apos;s public stats don&apos;t expose a rate we can quote. A hedge offsets price moves; it can still be liquidated if the price moves against the perp.</p>
        </div>
      </section>
      <aside className="space-y-4 md:col-span-2">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="mb-2 font-semibold">Place it on Phoenix</h2>
          {m ? <GeoGate><a href={phoenixMarketUrl(m.symbol)} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-lg bg-canopy-600 px-4 py-2 font-medium text-white hover:bg-canopy-700">Open {m.symbol} on Phoenix ↗</a></GeoGate>
             : <p className="text-sm text-stone-500">Loading…</p>}
          <p className="mt-2 text-xs text-stone-500">Phoenix is a separate venue (mainnet, real funds, its own terms and access rules). Canopy never places orders for you.</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold">Phoenix markets (read-only)</h2>
          <table className="w-full text-left tabular-nums">
            <thead className="text-xs text-stone-500"><tr><th>Market</th><th>Max lev.</th><th>Taker</th><th>Status</th></tr></thead>
            <tbody>{(markets ?? []).map((x) => <tr key={x.symbol}><td>{x.symbol}</td><td>{x.maxLeverage}×</td><td>{(x.takerFee * 100).toFixed(4)}%</td><td>{x.status}</td></tr>)}</tbody>
          </table>
        </div>
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <p className="font-medium">Not financial advice. Perpetual futures are leveraged and can be liquidated.</p>
          <p className="mt-1">Phoenix perps are not available in the US, Canada, the UK or sanctioned regions.</p>
        </div>
      </aside>
    </div>
  );
}
