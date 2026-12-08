"use client";
import { use } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/Badge";
import { GeoGate } from "@/components/GeoGate";
import { PriceText } from "@/components/PriceText";
import { ProtectedPosition } from "@/components/ProtectedPosition";
import { cents, countdown, useCoverMarkets, useNow, usePythPriceStatus, useSidePrices } from "@/components/useCanopy";
import { usePhoenixMarkets, usePhoenixStats } from "@/components/usePhoenix";
import { FEEDS, comparatorWord, fmtPrice, toNum, type CoverMarket } from "@/lib/canopy";
import { PHOENIX_FOR_FEED, phoenixMarketUrl } from "@/lib/phoenix";
import { ASSETS } from "@/lib/assets";


function LadderRow({ m, now }: { m: CoverMarket; now: number }) {
  const sp = useSidePrices(m);
  return (
    <tr className="border-t border-stone-100">
      <td className="py-2 pr-2">{comparatorWord(m.comparator)} <b className="tabular-nums">{fmtPrice(m.strike, m.expo)}</b></td>
      <td className="py-2 pr-2 text-stone-500">{countdown(m.expiry - now)}</td>
      <td className="py-2 pr-2 font-semibold tabular-nums text-canopy-700">{sp ? cents(sp.yes) : "…"}</td>
      <td className="py-2 pr-2 font-semibold tabular-nums text-stone-700">{sp ? cents(sp.no) : "…"}</td>
      <td className="py-2 text-right"><Link className="rounded-lg bg-canopy-600 px-3 py-1 text-xs font-medium text-white hover:bg-canopy-700" href={`/market/${m.address.toBase58()}`}>Trade</Link></td>
    </tr>
  );
}

export default function AssetPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = use(params);
  const asset = ASSETS[key.toLowerCase()];
  if (!asset) notFound();
  const feed = FEEDS.find((f) => f.key === asset.feed)!;
  const symbol = PHOENIX_FOR_FEED[feed.key];
  const { price: pp, error: ppErr } = usePythPriceStatus(feed);
  const { markets: phx } = usePhoenixMarkets([symbol]);
  const { stats, error: sErr } = usePhoenixStats(symbol);
  const pm = phx?.find((x) => x.symbol === symbol);
  const { markets, error } = useCoverMarkets();
  const now = useNow(5000);
  const spot = pp ? toNum(pp.price, pp.expo) : null;
  const ladder = (markets ?? []).filter((m) => m.feed?.key === feed.key && m.status === "OPEN" && m.expiry > now + 30)
    .sort((a, b) => a.expiry - b.expiry || toNum(a.strike, a.expo) - toNum(b.strike, b.expo));

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-stone-200 bg-white p-5">
        <p className="text-xs uppercase tracking-wide text-stone-500">{feed.category} · {asset.blurb}</p>
        <h1 className="mt-1 text-3xl font-semibold">{asset.name}</h1>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div><dt className="text-stone-500">Pyth price (devnet)</dt><dd className="text-xl font-semibold tabular-nums"><PriceText price={pp} error={ppErr} /></dd><dd className="text-xs text-stone-400">Trading hours: {feed.schedule}</dd></div>
          <div><dt className="text-stone-500">Phoenix {symbol} mark</dt><dd className="text-xl font-semibold tabular-nums">{stats ? stats.mark_price : sErr ? "Unavailable" : "…"}</dd><dd className="text-xs text-stone-400">mainnet, read-only</dd></div>
          <div><dt className="text-stone-500">Funding</dt><dd className="font-medium">{pm?.fundingIntervalSeconds ? `every ${pm.fundingIntervalSeconds / 3600}h` : "…"}</dd><dd className="text-xs text-stone-400">rate not exposed by Phoenix&apos;s public stats</dd></div>
          <div><dt className="text-stone-500">Max leverage</dt><dd className="font-medium">{pm?.maxLeverage ? `${pm.maxLeverage}×` : "…"}</dd><dd className="text-xs text-stone-400">taker fee {pm ? `${(pm.takerFee * 100).toFixed(3)}%` : "…"}</dd></div>
        </dl>
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-semibold">Canopy markets on {asset.name}</h2><Badge kind="LIVE (devnet)" />
          <span className="text-xs text-stone-500">Seeded demo liquidity · test-USDC · settled by Pyth at expiry</span>
        </div>
        {error && <p className="mt-2 text-sm text-red-700">Could not load markets: {error}</p>}
        {!markets && !error && <p className="mt-2 text-sm text-stone-500">Loading markets…</p>}
        {markets && !ladder.length && <p className="mt-2 text-sm text-stone-600">No open {asset.name} markets right now. <Link className="underline" href="/protect">Create one</Link>.</p>}
        {ladder.length > 0 && (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[28rem] text-left text-sm">
              <thead className="text-xs text-stone-500"><tr><th className="py-1">Pays YES if price at expiry is</th><th>Expires in</th><th>YES</th><th>NO</th><th /></tr></thead>
              <tbody>{ladder.map((m) => <LadderRow key={m.address.toBase58()} m={m} now={now} />)}</tbody>
            </table>
            <p className="mt-2 text-xs text-stone-500">Prices are live pm-AMM quotes for a 1 test-USDC buy (cost per $1 payout).{spot != null ? ` Spot now ${spot.toLocaleString("en-US", { maximumFractionDigits: 4 })}.` : ""}</p>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-1 text-lg font-semibold">Protect a {asset.name} position</h2>
        <p className="mb-3 text-sm text-stone-600">Your position (read from Phoenix if you hold one, or typed in), the matching Canopy cover at its live quote, a payoff chart and a Guard alert.</p>
        <ProtectedPosition lockFeed={feed.key} />
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-stone-200 bg-white p-4 text-sm">
          <h2 className="font-semibold">Hedge with a perp</h2>
          <p className="mt-1 text-stone-600">Size a {symbol} perp hedge for an amount of money exposed to {asset.name}.</p>
          <Link className="mt-3 inline-flex rounded-lg px-4 py-2 font-medium ring-1 ring-stone-300 hover:bg-stone-50" href={`/lock?symbol=${symbol}`}>Open the Lock calculator →</Link>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold">Trade {symbol} on Phoenix</h2>
          <GeoGate><a href={phoenixMarketUrl(symbol)} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-lg bg-canopy-600 px-4 py-2 font-medium text-white hover:bg-canopy-700">Open {symbol} on Phoenix ↗</a></GeoGate>
          <p className="mt-2 text-xs text-stone-500">Phoenix is a separate venue (mainnet, real funds, its own terms). Canopy never places orders for you. Not financial advice.</p>
        </div>
      </section>
    </div>
  );
}
