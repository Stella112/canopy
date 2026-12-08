"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { Badge } from "@/components/Badge";
import { GeoGate } from "@/components/GeoGate";
import { useCoverMarkets, useNow } from "@/components/useCanopy";
import { usePhoenixMarkets, usePhoenixStats } from "@/components/usePhoenix";
import { LOCK_SYMBOLS, PHOENIX_FOR_FEED, fetchTraderState, flattenPositions, phoenixMarketUrl, type PhoenixMarket, type PhoenixPosition } from "@/lib/phoenix";
import { FEEDS } from "@/lib/canopy";

/** Phoenix symbol → Canopy connections. Protection is available only where a Pyth feed is posted on devnet (config/feeds.json). */
const CONNECT: Record<string, { label: string; tags: string; asset?: string; feed?: string; note?: string }> = {
  GOLD: { label: "Gold", tags: "Predictions · Hedge · Protect", asset: "gold", feed: "XAU" },
  WTIOIL: { label: "Crude oil (WTI)", tags: "Market data · Exposure calculator", note: "Oil cover is on the roadmap: no Pyth oil price is posted on Solana devnet." },
  SOL: { label: "Solana", tags: "Predictions · Protected Perps", asset: "sol", feed: "SOL" },
  BTC: { label: "Bitcoin", tags: "Predictions · Risk monitoring", asset: "btc", feed: "BTC" },
  EURUSD: { label: "Currencies (EUR/USD)", tags: "FX · Currency exposure · Protection", feed: "EURUSD" },
};
const feedForSymbol = (sym: string) => Object.entries(PHOENIX_FOR_FEED).find(([, s]) => s === sym)?.[0];

function PerpCard({ m, symbol, openMarkets }: { m: PhoenixMarket | undefined; symbol: string; openMarkets: number }) {
  const c = CONNECT[symbol];
  const { stats, error } = usePhoenixStats(symbol, 20000);
  const protectable = !!c.feed && FEEDS.some((f) => f.key === c.feed && f.status === "LIVE");
  return (
    <article className="flex flex-col rounded-xl border border-stone-200 bg-white p-4 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold">{c.label}</h2>
          <p className="text-xs text-stone-500">{symbol} · {c.tags}</p>
        </div>
        <span className="text-right">
          <span className="block text-lg font-semibold tabular-nums">{stats ? stats.mark_price : error ? "Unavailable" : "…"}</span>
          <span className="text-xs text-stone-400">Phoenix mark</span>
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
        <div><dt className="text-stone-500">Max leverage</dt><dd className="font-medium">{m?.maxLeverage ? `${m.maxLeverage}×` : "…"}</dd></div>
        <div><dt className="text-stone-500">Taker fee</dt><dd className="font-medium">{m ? `${(m.takerFee * 100).toFixed(3)}%` : "…"}</dd></div>
        <div><dt className="text-stone-500">Funding</dt><dd className="font-medium">{m?.fundingIntervalSeconds ? `every ${m.fundingIntervalSeconds / 3600}h` : "…"}</dd></div>
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        {protectable ? <Badge kind="LIVE (devnet)">Protection available</Badge> : <Badge kind="ROADMAP">Protection: roadmap</Badge>}
        {protectable && <span className="text-stone-500">{openMarkets} open Canopy market{openMarkets === 1 ? "" : "s"}</span>}
      </div>
      {c.note && <p className="mt-2 text-xs text-stone-500">{c.note}</p>}
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {c.asset && <Link className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-medium text-white" href={`/asset/${c.asset}`}>Predictions</Link>}
        {!c.asset && protectable && <Link className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-medium text-white" href="/explore">Predictions</Link>}
        <Link className="rounded-lg px-3 py-1.5 text-xs font-medium ring-1 ring-stone-300" href={`/lock?symbol=${symbol}`}>{protectable ? "Hedge" : "Exposure calculator"}</Link>
        {protectable && <Link className="rounded-lg px-3 py-1.5 text-xs font-medium ring-1 ring-stone-300" href={`/perps/protected?feed=${c.feed}`}>Protect a position</Link>}
      </div>
    </article>
  );
}

function MyPositions() {
  const { publicKey } = useWallet();
  const [rows, setRows] = useState<PhoenixPosition[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!publicKey) { setRows(null); return; }
    fetchTraderState(publicKey.toBase58()).then((r) => setRows(flattenPositions(r))).catch((e) => setErr(e.message));
  }, [publicKey]);
  if (!publicKey) return <p className="text-sm text-stone-500">Connect a wallet to see your Phoenix positions here (read-only).</p>;
  if (err) return <p className="text-sm text-red-700">Phoenix lookup failed: {err}</p>;
  if (!rows) return <p className="text-sm text-stone-500">Looking up your Phoenix positions…</p>;
  if (!rows.length) return <p className="text-sm text-stone-500">No open Phoenix positions for this wallet.</p>;
  return (
    <ul className="space-y-2 text-sm">
      {rows.map((p) => {
        const feed = feedForSymbol(p.symbol);
        return (
          <li key={`${p.subaccount}-${p.symbol}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2">
            <span>{p.side === "L" ? "Long" : "Short"} {p.size ?? "?"} {p.symbol}{p.entry != null ? ` @ ${p.entry}` : ""}{p.liq != null ? ` · liq ${p.liq}` : ""}</span>
            {feed ? <Link className="text-xs font-medium text-canopy-700 underline" href={`/perps/protected?feed=${feed}`}>See protection →</Link> : <span className="text-xs text-stone-400">No Canopy protection for this market</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** Canopy Perps: Phoenix markets with their Canopy connections. Read-only; Canopy places no perp orders. */
export default function PerpsPage() {
  const { markets: phx, error } = usePhoenixMarkets(LOCK_SYMBOLS);
  const { markets } = useCoverMarkets();
  const now = useNow(15000);
  const openFor = (feed?: string) => (markets ?? []).filter((m) => m.feed?.key === feed && m.status === "OPEN" && m.expiry > now).length;
  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-semibold">Perps</h1><Badge kind="LIVE (mainnet data)">Phoenix data: read-only</Badge></div>
        <p className="mt-1 text-stone-600">Perpetual markets on Phoenix, each connected to the Canopy prediction markets that could offset part of a loss. Canopy never places perp orders for you.</p>
      </div>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Phoenix data unavailable: {error}</p>}
      <section className="rounded-xl border border-stone-200 bg-white p-4">
        <h2 className="mb-2 font-semibold">Your Phoenix positions</h2>
        <MyPositions />
      </section>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {LOCK_SYMBOLS.map((s) => <PerpCard key={s} symbol={s} m={phx?.find((x) => x.symbol === s)} openMarkets={openFor(CONNECT[s]?.feed)} />)}
      </div>
      <section className="rounded-xl border border-stone-200 bg-white p-4 text-sm">
        <h2 className="mb-2 font-semibold">Trade on Phoenix</h2>
        <GeoGate><a href={phoenixMarketUrl("GOLD")} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-lg bg-canopy-600 px-4 py-2 font-medium text-white hover:bg-canopy-700">Open Phoenix ↗</a></GeoGate>
        <p className="mt-2 text-xs text-stone-500">Phoenix is a separate venue (mainnet, real funds, its own terms). Perps are leveraged and can be liquidated; cover pays only on the price at expiry and does not prevent liquidation. Not financial advice.</p>
      </section>
    </div>
  );
}
