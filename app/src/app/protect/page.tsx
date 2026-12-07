"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { BuyPanel } from "@/components/BuyPanel";
import { CoverDisclosure } from "@/components/Disclosures";
import { Badge } from "@/components/Badge";
import { PriceText } from "@/components/PriceText";
import { countdown, useCoverMarkets, useNow, usePythPriceStatus } from "@/components/useCanopy";
import { FEEDS, comparatorWord, fmtPrice, ruleText, toNum } from "@/lib/canopy";

/** Protect flow (T1): describe your exposure → Canopy recommends an open market → live AMM quote → buy. */
export default function ProtectPage() {
  const live = FEEDS.filter((f) => f.status === "LIVE");
  const [feedKey, setFeedKey] = useState(live[0].key);
  const [hurtsWhen, setHurtsWhen] = useState<"falls" | "rises">("falls");
  const [level, setLevel] = useState("");
  const feed = live.find((f) => f.key === feedKey)!;
  const { price, error: priceErr } = usePythPriceStatus(feed);
  const { markets } = useCoverMarkets();
  const now = useNow(5000);

  const rec = useMemo(() => {
    const cmp = hurtsWhen === "falls" ? 0 : 1;
    const target = Number(level);
    const open = (markets ?? []).filter((m) => m.feed?.key === feedKey && m.comparator === cmp && m.status === "OPEN" && m.expiry > now + 30);
    if (!open.length) return null;
    // Closest strike to the user's worry level (or to spot if none given); tie → sooner expiry.
    const ref = Number.isFinite(target) && target > 0 ? target : price ? toNum(price.price, price.expo) : 0;
    return [...open].sort((a, b) => Math.abs(toNum(a.strike, a.expo) - ref) - Math.abs(toNum(b.strike, b.expo) - ref) || a.expiry - b.expiry)[0];
  }, [markets, feedKey, hurtsWhen, level, price, now]);

  return (
    <div className="grid gap-6 md:grid-cols-5">
      <section className="space-y-5 md:col-span-3">
        <div>
          <h1 className="text-2xl font-semibold">Protect a position in 3 steps</h1>
          <p className="mt-1 text-stone-600">Tell us what you&apos;re exposed to. We find a market that pays out if that price moves against you.</p>
        </div>
        <ol className="space-y-4">
          <li className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-sm font-semibold">1 · What price are you exposed to?</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {FEEDS.map((f) => (
                <button key={f.key} disabled={f.status !== "LIVE"} onClick={() => setFeedKey(f.key)}
                  aria-pressed={feedKey === f.key} className={`rounded-full px-3 py-1 text-sm ring-1 disabled:cursor-not-allowed disabled:opacity-50 ${feedKey === f.key ? "bg-canopy-600 text-white ring-canopy-600" : "bg-white ring-stone-300"}`}>
                  {f.label}{f.status !== "LIVE" ? " (roadmap)" : ""}
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm text-stone-600">Pyth price now: <PriceText price={price} error={priceErr} /></p>
          </li>
          <li className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-sm font-semibold">2 · When does it hurt you?</p>
            <div className="mt-2 flex gap-2">
              {(["falls", "rises"] as const).map((h) => (
                <button key={h} onClick={() => setHurtsWhen(h)} aria-pressed={hurtsWhen === h} className={`rounded-lg px-3 py-1.5 text-sm ring-1 ${hurtsWhen === h ? "bg-canopy-600 text-white ring-canopy-600" : "bg-white ring-stone-300"}`}>
                  When the price {h}
                </button>
              ))}
            </div>
            <label className="mt-3 block text-sm">
              Price level you worry about (optional)
              <input inputMode="decimal" value={level} onChange={(e) => setLevel(e.target.value)} placeholder={price ? fmtPrice(price.price, price.expo).replace(/,/g, "") : ""}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" />
            </label>
          </li>
          <li className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-sm font-semibold">3 · Recommended cover</p>
            {!markets && <p className="mt-2 text-sm text-stone-500">Loading markets…</p>}
            {markets && !rec && (
              <p className="mt-2 text-sm text-stone-600">No open {feed.label} market pays when the price {hurtsWhen} right now. <Link className="underline" href="/explore">Browse all markets</Link>.</p>
            )}
            {rec && (
              <div className="mt-2 space-y-2 text-sm">
                <div className="flex items-center gap-2"><Badge kind="LIVE (devnet)" /><span className="text-stone-500">expires in {countdown(rec.expiry - now)}</span></div>
                <p className="text-base font-medium">Pays if {feed.label} is {comparatorWord(rec.comparator)} {fmtPrice(rec.strike, rec.expo)} at expiry.</p>
                <p className="text-stone-600">{ruleText(rec)}</p>
                <Link className="text-canopy-700 underline" href={`/market/${rec.address.toBase58()}`}>Market details</Link>
              </div>
            )}
          </li>
        </ol>
      </section>
      <aside className="space-y-4 md:col-span-2">
        {rec && <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"><h2 className="mb-3 font-semibold">Buy this cover</h2><BuyPanel m={rec} /></div>}
        <CoverDisclosure />
      </aside>
    </div>
  );
}
