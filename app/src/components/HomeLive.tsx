"use client";
import Link from "next/link";
import { FEEDS, fmtPrice, type CoverMarket, type Feed } from "@/lib/canopy";
import { MarketCard } from "@/components/MarketCard";
import { useCoverMarkets, useNow, usePythPrice } from "@/components/useCanopy";

function PriceTile({ f }: { f: Feed }) {
  const p = usePythPrice(f, 10000);
  return (
    <div className="rounded-xl bg-white/10 px-3 py-2.5 ring-1 ring-white/15">
      <p className="text-xs text-canopy-100/80">{f.label}</p>
      <p className="text-lg font-semibold tabular-nums text-white">{p ? fmtPrice(p.price, p.expo) : "…"}</p>
    </div>
  );
}

/** Live Pyth prices for every LIVE feed, read from devnet. Sits inside the dark hero. */
export function HeroPrices() {
  const live = FEEDS.filter((f) => f.status === "LIVE");
  return (
    <div>
      <p className="mb-2 text-xs uppercase tracking-widest text-canopy-100/70">Live Pyth prices on Solana devnet</p>
      <div className="grid grid-cols-2 gap-2">{live.map((f) => <PriceTile key={f.key} f={f} />)}</div>
    </div>
  );
}

/** One card per distinct open market (same feed, side, strike, exponent and exact expiry = duplicate), soonest expiry first. */
function distinctOpen(ms: CoverMarket[], now: number) {
  const seen = new Set<string>();
  return ms
    .filter((m) => m.status === "OPEN" && m.expiry > now)
    .sort((a, b) => a.expiry - b.expiry)
    .filter((m) => {
      const k = `${m.feedId}|${m.comparator}|${m.strike}|${m.expo}|${m.expiry}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

export function OpenMarkets({ limit = 4 }: { limit?: number }) {
  const { markets, error } = useCoverMarkets(30000);
  const now = useNow(10000);
  const open = markets ? distinctOpen(markets, now) : [];
  return (
    <section>
      <div className="mb-3 flex items-end justify-between">
        <div>
          <h2 className="text-lg font-semibold">Open markets</h2>
          <p className="text-sm text-stone-600">Explore active prediction markets. Each resolves under its published Pyth settlement rule.</p>
        </div>
        <Link href="/explore" className="shrink-0 text-sm font-medium text-canopy-700 hover:underline">See all →</Link>
      </div>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Could not load markets: {error}</p>}
      {!markets && !error && (
        <div className="grid gap-3 sm:grid-cols-2">{[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-stone-200/60" />)}</div>
      )}
      {markets && open.length === 0 && (
        <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">
          No open markets right now. <Link href="/protect" className="font-medium text-canopy-700 underline">Find or create protection</Link>, or <Link href="/explore" className="font-medium text-canopy-700 underline">browse settled markets</Link>.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">{open.slice(0, limit).map((m) => <MarketCard key={m.address.toBase58()} m={m} />)}</div>
    </section>
  );
}
