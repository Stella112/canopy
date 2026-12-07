"use client";
import { ExistingMarkets } from "@/components/ExistingMarkets";
import { useState } from "react";
import { FEEDS, fmtPrice } from "@/lib/canopy";
import { Badge } from "@/components/Badge";
import { MarketCard } from "@/components/MarketCard";
import { useCoverMarkets, usePythPrice } from "@/components/useCanopy";
import type { Feed } from "@/lib/canopy";

const CATEGORIES = ["All", "Energy", "Inflation", "Currency", "Metals", "Crypto"] as const;

function FeedTile({ f }: { f: Feed }) {
  const p = usePythPrice(f.status === "LIVE" ? f : undefined, 10000);
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">{f.label}</p>
        <Badge kind={f.status === "LIVE" ? "LIVE (devnet)" : "ROADMAP"} />
      </div>
      <p className="mt-1 text-lg font-semibold tabular-nums">{p ? fmtPrice(p.price, p.expo) : f.status === "LIVE" ? "…" : "—"}</p>
      <p className="text-xs text-stone-500">{f.status === "LIVE" ? `Pyth on devnet · ${f.schedule}` : f.note}</p>
    </div>
  );
}

export default function ExplorePage() {
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]>("All");
  const { markets, error } = useCoverMarkets();
  const feeds = FEEDS.filter((f) => cat === "All" || f.category === cat);
  const shown = (markets ?? []).filter((m) => cat === "All" || m.feed?.category === cat);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Explore cover markets</h1>
        <p className="mt-1 text-stone-600">One market engine, many price feeds. Every market settles from a Pyth price on-chain.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button key={c} onClick={() => setCat(c)}
            aria-pressed={cat === c} className={`rounded-full px-3 py-1 text-sm ring-1 ${cat === c ? "bg-canopy-600 text-white ring-canopy-600" : "bg-white text-stone-700 ring-stone-300 hover:bg-stone-100"}`}>
            {c}
          </button>
        ))}
      </div>
      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Price feeds</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{feeds.map((f) => <FeedTile key={f.key} f={f} />)}</div>
      </section>
      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Markets</h2>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Could not load markets: {error}</p>}
        {!markets && !error && <p className="text-stone-500">Loading markets from devnet…</p>}
        {markets && shown.length === 0 && (
          <p className="rounded-lg border border-dashed border-stone-300 p-6 text-center text-stone-500">
            No {cat === "All" ? "" : cat.toLowerCase() + " "}markets yet.{cat === "Energy" ? " Oil is on the roadmap: no Pyth oil feed is posted on devnet." : ""}
            {cat === "Inflation" ? " Canopy can't create inflation markets: there is no verified Pyth inflation feed. Other venues may list inflation markets; Canopy can't list them yet — see below." : ""}
          </p>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{shown.map((m) => <MarketCard key={m.address.toBase58()} m={m} />)}</div>
      </section>
      <ExistingMarkets />
    </div>
  );
}
