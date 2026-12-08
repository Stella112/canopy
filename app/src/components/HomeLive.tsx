"use client";
import Link from "next/link";
import { FEEDS, fmtPrice, type CoverMarket, type Feed } from "@/lib/canopy";
import { MarketCard } from "@/components/MarketCard";
import { useCoverMarkets, useNow, usePythPrice } from "@/components/useCanopy";
import { PoolCard } from "@/components/PoolCard";
import { usePools } from "@/components/usePools";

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
      <p className="mb-2 text-xs uppercase tracking-widest text-canopy-100/70">Market watch · live Pyth prices (devnet)</p>
      <div className="grid grid-cols-2 gap-2">{live.map((f) => <PriceTile key={f.key} f={f} />)}</div>
    </div>
  );
}

/** One card per distinct open market (same feed, side, strike and expiry minute = duplicate), soonest expiry first. */
function distinctOpen(ms: CoverMarket[], now: number) {
  const seen = new Set<string>();
  return ms
    .filter((m) => m.status === "OPEN" && m.expiry > now)
    .sort((a, b) => a.expiry - b.expiry)
    .filter((m) => {
      const k = `${m.feedId}|${m.comparator}|${m.strike}|${Math.round(m.expiry / 60)}`;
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
          <p className="text-sm text-stone-600">Soonest to settle first. YES/NO prices are live pm-AMM quotes; each settles from a Pyth price.</p>
        </div>
        <Link href="/explore" className="shrink-0 text-sm font-medium text-canopy-700 hover:underline">See all →</Link>
      </div>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Could not load markets: {error}</p>}
      {!markets && !error && (
        <div className="grid gap-3 sm:grid-cols-2">{[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-stone-200/60" />)}</div>
      )}
      {markets && open.length === 0 && (
        <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">
          No open markets right now. <Link href="/protect" className="font-medium text-canopy-700 underline">Create one in Protect</Link>.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">{open.slice(0, limit).map((m) => <MarketCard prices key={m.address.toBase58()} m={m} />)}</div>
    </section>
  );
}

/** Real pools from the pool program, largest vault first. */
export function TogetherSection() {
  const { pools, error } = usePools();
  const top = (pools ?? []).slice().sort((a, b) => Number(b.usdc - a.usdc)).slice(0, 3);
  return (
    <section>
      <div className="mb-3 flex items-end justify-between">
        <div>
          <h2 className="text-lg font-semibold">Protect together</h2>
          <p className="text-sm text-stone-600">Pool test-USDC with friends or a co-op, vote to buy cover, split the payout. No one can move member funds.</p>
        </div>
        <Link href="/pools" className="shrink-0 text-sm font-medium text-canopy-700 hover:underline">All pools →</Link>
      </div>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Could not load pools: {error}</p>}
      {!pools && !error && <div className="grid gap-3 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-stone-200/60" />)}</div>}
      <div className="grid gap-3 sm:grid-cols-3">
        {top.map((p) => <PoolCard key={p.address.toBase58()} p={p} />)}
        <Link href="/pools#create" className="flex flex-col justify-center rounded-xl border border-dashed border-canopy-600/40 bg-canopy-50 p-4 hover:bg-canopy-100">
          <p className="font-medium text-canopy-700">+ Start a pool or Circle</p>
          <p className="mt-1 text-sm text-stone-600">Invite friends with a link. Everyone keeps their own share.</p>
        </Link>
      </div>
    </section>
  );
}
