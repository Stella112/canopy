"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { BuyPanel } from "@/components/BuyPanel";
import { CoverDisclosure } from "@/components/Disclosures";
import { Badge } from "@/components/Badge";
import { PriceText } from "@/components/PriceText";
import { countdown, useCoverMarkets, useNow, usePythPriceStatus } from "@/components/useCanopy";
import { ExposureQuote } from "@/components/ExposureQuote";
import { FEEDS, comparatorWord, fmtPrice, ruleText, toNum } from "@/lib/canopy";
import { lossAt } from "@/lib/sizing";
import { findLadder } from "@/lib/ladder";
import { LadderPanel } from "@/components/LadderPanel";

/** Protect flow (T1): describe your exposure → Canopy recommends an open market → live AMM quote → buy. */
export default function ProtectPage() {
  const live = FEEDS.filter((f) => f.status === "LIVE");
  const [feedKey, setFeedKey] = useState(live[0].key);
  const [hurtsWhen, setHurtsWhen] = useState<"falls" | "rises">("falls");
  const [level, setLevel] = useState("");
  const [expMode, setExpMode] = useState<"hold" | "spend">("hold");
  const [expAmt, setExpAmt] = useState("");
  const [payAmt, setPayAmt] = useState(10);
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

  const cmp: 0 | 1 = hurtsWhen === "falls" ? 0 : 1;
  const ladder = useMemo(() => findLadder(markets ?? [], feedKey, cmp, now), [markets, feedKey, cmp, now]);
  const spot = price ? toNum(price.price, price.expo) : 0;
  const exposureUsd = (() => { const v = Number(expAmt); return Number.isFinite(v) && v > 0 ? (expMode === "hold" ? v * spot : v) : 0; })();
  const feared = Number(level) > 0 ? Number(level) : rec ? toNum(rec.strike, rec.expo) : 0;
  const loss = lossAt(exposureUsd, spot, feared, hurtsWhen);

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
            <div className="mt-3 text-sm">
              <p>How big is your exposure? (optional — sizes the cover for you)</p>
              <div className="mt-1 flex gap-2">
                {(["hold", "spend"] as const).map((k) => (
                  <button key={k} onClick={() => setExpMode(k)} aria-pressed={expMode === k} className={`rounded-lg px-3 py-1.5 text-sm ring-1 ${expMode === k ? "bg-canopy-600 text-white ring-canopy-600" : "bg-white ring-stone-300"}`}>
                    {k === "hold" ? `I hold units of ${feed.key}` : "I spend an amount on it (USD)"}
                  </button>
                ))}
              </div>
              <input inputMode="decimal" value={expAmt} onChange={(e) => setExpAmt(e.target.value)} aria-label="Exposure amount"
                placeholder={expMode === "hold" ? "e.g. 100 units" : "e.g. 2000 USD per month"} className="mt-2 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" />
              {exposureUsd > 0 && feared > 0 && (
                <p className="mt-2 text-stone-600">
                  {loss > 0
                    ? <>If {feed.label} {hurtsWhen === "falls" ? "falls" : "rises"} to {feared.toLocaleString("en-US", { maximumFractionDigits: 6 })}, that costs you about <span className="font-semibold tabular-nums">${loss.toLocaleString("en-US", { maximumFractionDigits: 2 })}</span> (your ${exposureUsd.toLocaleString("en-US", { maximumFractionDigits: 2 })} × the move from today&apos;s price).</>
                    : <>At {feared.toLocaleString("en-US", { maximumFractionDigits: 6 })} the price hasn&apos;t moved against you yet — enter the level you worry about above.</>}
                </p>
              )}
            </div>
          </li>
          <li className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-sm font-semibold">3 · Recommended cover</p>
            {!markets && <p className="mt-2 text-sm text-stone-500">Loading markets…</p>}
            {markets && !rec && (
              <p className="mt-2 text-sm text-stone-600">No open {feed.label} market pays when the price {hurtsWhen} right now. <Link className="underline" href="/find">Create one yourself</Link> or <Link className="underline" href="/explore">browse all markets</Link>.</p>
            )}
            {rec && (
              <div className="mt-2 space-y-2 text-sm">
                <div className="flex items-center gap-2"><Badge kind="LIVE (devnet)" /><span className="text-stone-500">expires in {countdown(rec.expiry - now)}</span></div>
                <p className="text-base font-medium">Pays if {feed.label} is {comparatorWord(rec.comparator)} {fmtPrice(rec.strike, rec.expo)} at expiry.</p>
                <p className="text-stone-600">{ruleText(rec)}</p>
                <Link className="text-canopy-700 underline" href={`/market/${rec.address.toBase58()}`}>Market details</Link>
                {loss > 0 && <ExposureQuote m={rec} lossUsd={loss} onPay={setPayAmt} />}
                {loss > 0 && <p className="text-xs text-stone-500">All-or-nothing: the payout is fixed. It pays the full amount if the condition is true at expiry and nothing otherwise; a bigger move is not paid extra.</p>}
              </div>
            )}
          </li>
          <li className="rounded-xl border border-stone-200 bg-white p-4">
            <p className="text-sm font-semibold">Or: a Smart Cover ladder (bigger move, bigger payout)</p>
            {ladder.length >= 2
              ? <div className="mt-2"><LadderPanel rungs={ladder} comparator={cmp} now={now} /></div>
              : <p className="mt-2 text-sm text-stone-600">No ladder is available for {feed.label} when the price {hurtsWhen} — it needs at least two open markets at different strikes with the same expiry.</p>}
          </li>
        </ol>
      </section>
      <aside className="space-y-4 md:col-span-2">
        {rec && <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"><h2 className="mb-3 font-semibold">Buy this cover</h2><BuyPanel key={`${rec.address.toBase58()}-${payAmt}`} m={rec} defaultAmount={payAmt} /></div>}
        <CoverDisclosure />
      </aside>
    </div>
  );
}
