"use client";
import { useEffect, useState } from "react";
import type { ExtEvent } from "@/lib/jupiter";
import { JUP_PRODUCT_URL } from "@/lib/jupiter";
import { JUP_LINK_BLOCKED } from "@/lib/geo";

interface Resp { events: ExtEvent[]; unavailable: boolean; note?: string; fetchedAt?: string }

const cents = (p: number | null) => (p === null ? "—" : p < 0.01 ? "<1¢" : `${Math.round(p * 100)}¢`);
const usd = (n: number | null) => (n === null ? "—" : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(0)}K` : `$${n.toFixed(0)}`);

/** External prediction markets, read-only, via Jupiter (Polymarket). Never merged with Canopy's own markets or volume. */
export function ExternalMarkets({ category, ids, onCount, pick }: { category?: string; ids?: string[]; onCount?: (n: number) => void; pick?: { selected: string[]; toggle: (id: string) => void } }) {
  const q = ids?.length ? `ids=${ids.map(encodeURIComponent).join(",")}` : `category=${encodeURIComponent(category ?? "Trending")}`;
  const [data, setData] = useState<Resp | null>(null);
  const [country, setCountry] = useState<string | null>(null);
  useEffect(() => {
    setData(null);
    fetch(`/api/jupiter?${q}`).then((r) => r.json()).then((d: Resp) => { setData(d); onCount?.(d.events.length); })
      .catch(() => { setData({ events: [], unavailable: true, note: "network error" }); onCount?.(0); });
  }, [q, onCount]);
  useEffect(() => { fetch("/api/geo").then((r) => r.json()).then((g) => setCountry(g.country)).catch(() => {}); }, []);
  const linkBlocked = country ? JUP_LINK_BLOCKED[country] : undefined;

  if (!data) return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1].map((i) => <div key={i} className="h-36 animate-pulse rounded-xl bg-stone-200/60" />)}</div>;
  if (data.unavailable) return (
    <div className="rounded-xl border border-dashed border-stone-300 bg-white p-4 text-sm text-stone-600">
      <span className="mr-2 rounded-full bg-stone-200 px-2 py-0.5 text-xs font-medium text-stone-600">UNAVAILABLE</span>
      External markets via Jupiter are unavailable right now{data.note ? ` (${data.note})` : ""}.
    </div>
  );
  if (!data.events.length) return null;
  return (
    <div className="space-y-2">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.events.map((e) => (
          <article key={e.eventId} className="flex flex-col rounded-xl border border-stone-200 bg-white p-4 text-sm">
            <div className="flex items-center gap-2 text-xs">
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 font-medium text-indigo-800 ring-1 ring-inset ring-indigo-600/30">EXTERNAL</span>
              <span className="text-stone-500">via Jupiter · {e.provider === "polymarket" ? "Polymarket" : e.provider}</span>
            </div>
            <h3 className="mt-2 font-semibold leading-snug">{e.title}</h3>
            {pick && (
              <label className="mt-1 flex items-center gap-2 text-xs text-stone-600">
                <input type="checkbox" checked={pick.selected.includes(e.eventId)} onChange={() => pick.toggle(e.eventId)} /> Add to my Circle
              </label>
            )}
            <ul className="mt-2 space-y-1">
              {e.outcomes.map((o) => (
                <li key={o.marketId} className="flex items-center justify-between gap-2">
                  <span className="truncate text-stone-700">{o.title}</span>
                  <span className="shrink-0 tabular-nums text-stone-600"><b className="text-canopy-700">YES {cents(o.yes)}</b> · NO {cents(o.no)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 text-xs text-stone-500">
              <span>{usd(e.volumeUsd)} Polymarket volume{e.closeTime ? ` · closes ${new Date(e.closeTime).toLocaleDateString()}` : ""}</span>
              {linkBlocked
                ? <span>Not available in {linkBlocked}</span>
                : <a className="font-medium text-canopy-700 underline" href={JUP_PRODUCT_URL} target="_blank" rel="noopener noreferrer">View on Jupiter ↗</a>}
            </div>
          </article>
        ))}
      </div>
      <p className="text-xs text-stone-500">
        External markets are run by Polymarket and shown read-only through Jupiter&apos;s API. They are not Canopy markets, trade with real money (not test-USDC),
        and their volume is theirs, not ours. Prices are the current buy price per $1 outcome. Not financial advice.
        {data.fetchedAt ? ` Updated ${new Date(data.fetchedAt).toLocaleTimeString()}.` : ""}
      </p>
    </div>
  );
}
