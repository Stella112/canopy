"use client";
import { useCallback, useState } from "react";
import Link from "next/link";
import { MarketCard } from "@/components/MarketCard";
import { ExternalMarkets } from "@/components/ExternalMarkets";
import { useCoverMarkets, useEconMarkets, useNow } from "@/components/useCanopy";
import { EconomyCard } from "@/components/EconomyCard";
import type { CoverMarket } from "@/lib/canopy";
import { JUP_CATEGORY } from "@/lib/jupiter";

export const CATEGORIES = ["Trending", "AI", "Technology", "Economy", "Crypto", "Energy", "Metals", "Currency", "Culture", "World"] as const;
export type Category = (typeof CATEGORIES)[number];

/** Which Canopy feed categories (config/feeds) show as native markets under each discovery category. */
const NATIVE: Partial<Record<Category, string[]>> = {
  Trending: ["Crypto", "Metals", "Currency", "Energy", "Inflation"],
  Crypto: ["Crypto"], Metals: ["Metals"], Currency: ["Currency"], Energy: ["Energy"], Economy: ["Inflation"],
};
const hasExternal = (c: Category) => c === "Trending" || c in JUP_CATEGORY;

function dedupe(list: CoverMarket[]) {
  const seen = new Set<string>();
  return list.filter((m) => { const k = `${m.feedId}|${m.comparator}|${m.strike}|${Math.round(m.expiry / 60)}`; if (seen.has(k)) return false; seen.add(k); return true; });
}

/** Markets-first browser: Canopy's own (NATIVE, devnet) markets, then external markets (EXTERNAL, via Jupiter), never mixed. */
export function MarketsBoard({ limit, query = "" }: { limit?: number; query?: string }) {
  const [cat, setCat] = useState<Category>("Trending");
  const [view, setView] = useState<"Open" | "Settled">("Open");
  const [extCount, setExtCount] = useState<number | null>(null);
  const onCount = useCallback((n: number) => setExtCount(n), []);
  const { markets, error } = useCoverMarkets();
  const { markets: econ } = useEconMarkets();
  const now = useNow(10000);
  const native = NATIVE[cat];
  const isOpen = (m: CoverMarket) => m.status === "OPEN" && m.expiry > now;
  const q = query.trim().toLowerCase();
  const hit = (...xs: (string | undefined)[]) => !q || xs.some((x) => x?.toLowerCase().includes(q));
  const inCat = (markets ?? []).filter((m) => native?.includes(m.feed?.category ?? "") && hit(m.feed?.label, m.feed?.key, m.feed?.category, m.label));
  const shown = dedupe(inCat.filter((m) => (view === "Open" ? isOpen(m) : !isOpen(m)))
    .sort((a, b) => (view === "Open" ? a.expiry - b.expiry : b.expiry - a.expiry))).slice(0, limit ?? 1000);
  const econShown = (cat === "Economy" || cat === "Trending" ? econ ?? [] : [])
    .filter((e) => (view === "Open" ? e.status === "OPEN" && e.closeTs > now : !(e.status === "OPEN" && e.closeTs > now)))
    .filter((e) => hit(e.indicator, e.country, e.label, "inflation economy cpi"))
    .sort((a, b) => a.closeTs - b.closeTs);
  const comingSoon = !native && !hasExternal(cat);
  const nativeEmpty = markets && native && shown.length === 0 && econShown.length === 0;

  const pick = (c: Category) => { setCat(c); setExtCount(null); };
  return (
    <div className="space-y-5">
      <div className="-mx-4 overflow-x-auto px-4 pb-1">
        <div className="flex w-max gap-2" role="tablist" aria-label="Market categories">
          {CATEGORIES.map((c) => (
            <button key={c} role="tab" aria-selected={cat === c} onClick={() => pick(c)}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm ring-1 ${cat === c ? "bg-stone-900 text-white ring-stone-900" : "bg-white text-stone-700 ring-stone-300 hover:bg-stone-100"}`}>
              {c}
            </button>
          ))}
        </div>
      </div>

      {comingSoon && <p className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-stone-500">{cat} markets: coming soon.</p>}

      {native && (
        <section>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Canopy markets <span className="font-normal normal-case">· devnet · {cat === "Economy" ? "settled from official data" : "settled by Pyth or official data"}</span></h2>
            <div role="tablist" className="flex rounded-lg bg-stone-100 p-0.5 text-sm">
              {(["Open", "Settled"] as const).map((v) => (
                <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
                  className={`rounded-md px-3 py-1 ${view === v ? "bg-white font-medium shadow-sm" : "text-stone-500"}`}>{v}</button>
              ))}
            </div>
          </div>
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Could not load markets: {error}</p>}
          {!markets && !error && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-xl bg-stone-200/60" />)}</div>}
          {nativeEmpty && (
            <p className="rounded-lg border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">
              No {view.toLowerCase()} Canopy {cat === "Trending" ? "" : cat.toLowerCase() + " "}markets right now.
              {cat === "Energy" ? " Oil is on the roadmap: no Pyth oil feed is posted on devnet." : ""}
              {cat === "Economy" ? " Canopy economy markets settle from official published figures; see Canopy Local for your country." : ""}
              {view === "Open" && cat !== "Energy" && cat !== "Economy" ? <> <Link className="underline" href="/protect">Create one</Link>.</> : null}
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {econShown.map((e) => <EconomyCard prices={view === "Open"} key={e.address.toBase58()} e={e} />)}
            {shown.map((m) => <MarketCard prices={view === "Open"} key={m.address.toBase58()} m={m} />)}
          </div>
        </section>
      )}

      {hasExternal(cat) && (
        <section>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-stone-500">Elsewhere <span className="font-normal normal-case">· real-money markets via Jupiter, read-only</span></h2>
          <ExternalMarkets category={cat} onCount={onCount} />
          {extCount === 0 && !native && <p className="rounded-xl border border-dashed border-stone-300 bg-white p-8 text-center text-stone-500">{cat} markets: coming soon.</p>}
        </section>
      )}
    </div>
  );
}
