"use client";
import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/Badge";
import { GuardDisclosure } from "@/components/Disclosures";
import { GuardLink } from "@/components/GuardLink";
import { PriceText } from "@/components/PriceText";
import { countdown, useCoverMarkets, useNow, usePythPriceStatus } from "@/components/useCanopy";
import { FEEDS, comparatorWord, fmtPrice, toNum } from "@/lib/canopy";
import { BOT_NAME, marketWatchPayload, telegramLink } from "@/lib/guard";

/** Guard (T3): monitor + Telegram alerts. Monitor only — never trades. */
export default function GuardPage() {
  const live = FEEDS.filter((f) => f.status === "LIVE");
  const [feedKey, setFeedKey] = useState(live[0].key);
  const [side, setSide] = useState<"L" | "S">("L");
  const [liq, setLiq] = useState("");
  const feed = live.find((f) => f.key === feedKey)!;
  const { price: p, error: pErr } = usePythPriceStatus(feed);
  const price = p ? toNum(p.price, p.expo) : null;
  const liqNum = Number(liq) > 0 ? Number(liq) : null;
  const { markets } = useCoverMarkets();
  const now = useNow(5000);
  const open = (markets ?? []).filter((m) => m.status === "OPEN").sort((a, b) => a.expiry - b.expiry);

  return (
    <div className="grid gap-6 md:grid-cols-5">
      <section className="space-y-5 md:col-span-3">
        <div>
          <div className="flex items-center gap-2"><h1 className="text-2xl font-semibold">Guard</h1><Badge kind="LIVE (devnet)" /></div>
          <p className="mt-1 text-stone-600">Get a Telegram message when the price gets close to your liquidation level, or when a market you hold is about to expire or settles. Guard watches; it never trades.</p>
        </div>

        <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="font-semibold">Liquidation-distance alert</h2>
          <div className="flex flex-wrap gap-2">
            {live.map((f) => (
              <button key={f.key} onClick={() => setFeedKey(f.key)}
                aria-pressed={feedKey === f.key} className={`rounded-full px-3 py-1 text-sm ring-1 ${feedKey === f.key ? "bg-canopy-600 text-white ring-canopy-600" : "bg-white ring-stone-300"}`}>{f.label}</button>
            ))}
          </div>
          <p className="text-sm text-stone-600">Pyth price now: <PriceText price={p} error={pErr} />
            {p && <span className="text-stone-400"> · updated {Math.max(0, now - p.publishTime)}s ago</span>}</p>
          <div className="flex gap-2">
            {(["L", "S"] as const).map((s) => (
              <button key={s} onClick={() => setSide(s)} aria-pressed={side === s} className={`rounded-lg px-3 py-1.5 text-sm ring-1 ${side === s ? "bg-canopy-600 text-white ring-canopy-600" : "bg-white ring-stone-300"}`}>
                {s === "L" ? "I'm long (hurts if it falls)" : "I'm short (hurts if it rises)"}
              </button>
            ))}
          </div>
          <label className="block text-sm">My liquidation price
            <input inputMode="decimal" value={liq} onChange={(e) => setLiq(e.target.value)} placeholder="e.g. 52.5" className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" />
          </label>
          <GuardLink feed={feed.key} side={side} liq={liqNum} price={price} />
          <p className="text-xs text-stone-500">Have a perp on Phoenix? <Link className="underline" href="/perps/protected">Protected Perps</Link> reads it by wallet address and fills this in.</p>
        </div>

        <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="font-semibold">Expiry and settlement alerts</h2>
          {!markets && <p className="text-sm text-stone-500">Loading markets…</p>}
          {markets && !open.length && <p className="text-sm text-stone-500">No open markets right now.</p>}
          <ul className="divide-y divide-stone-100">
            {open.map((m) => {
              const link = telegramLink(marketWatchPayload(m.address.toBase58()));
              return (
                <li key={m.address.toBase58()} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span><Link className="underline" href={`/market/${m.address.toBase58()}`}>{m.feed?.label ?? m.label}</Link> pays if {comparatorWord(m.comparator)} {fmtPrice(m.strike, m.expo)} · expires in {countdown(m.expiry - now)}</span>
                  {link && <a href={link} target="_blank" rel="noopener noreferrer" className="rounded-lg px-3 py-1 text-sky-700 ring-1 ring-sky-300 hover:bg-sky-50">Alert me</a>}
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-stone-500">You&apos;ll hear from @{BOT_NAME} 10 minutes before expiry, at expiry, and when the Pyth settlement lands (or if the market is flagged UNRESOLVED).</p>
        </div>
      </section>
      <aside className="space-y-4 md:col-span-2">
        <GuardDisclosure />
        <div className="rounded-xl border border-stone-200 bg-white p-4 text-sm text-stone-600">
          <p className="font-medium text-stone-800">How it works</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>The link opens a chat with @{BOT_NAME}; pressing Start sends your alert settings (nothing else).</li>
            <li>Canopy's alert service reads the same Pyth prices that settle Cover markets.</li>
            <li>It messages you only when the state changes: near, through, or back away from your level.</li>
          </ol>
          <p className="mt-2">Prices older than 10 minutes are ignored rather than alerted on.</p>
        </div>
      </aside>
    </div>
  );
}
