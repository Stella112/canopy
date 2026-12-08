"use client";
import { MarketsBoard } from "@/components/MarketsBoard";
import { FEEDS, fmtPrice } from "@/lib/canopy";
import { Badge } from "@/components/Badge";
import { usePythPrice } from "@/components/useCanopy";
import type { Feed } from "@/lib/canopy";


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
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Markets</h1>
        <p className="mt-1 text-stone-600">Canopy markets run on one on-chain engine and settle from Pyth prices. External markets are shown read-only and clearly labelled.</p>
      </div>
      <MarketsBoard />
      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Price feeds</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-3">{FEEDS.map((f) => <FeedTile key={f.key} f={f} />)}</div>
      </section>
    </div>
  );
}
