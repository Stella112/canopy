"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { MarketsBoard } from "@/components/MarketsBoard";
import { Ticker } from "@/components/Ticker";
import { cents, countdown, useEconMarkets, useNow, useSidePriceState } from "@/components/useCanopy";
import { asCover, countryName, econQuestion, type EconMarket } from "@/lib/economy";

function Featured({ e }: { e: EconMarket }) {
  const now = useNow();
  const { prices, failed } = useSidePriceState(asCover(e));
  return (
    <Link href={`/economy/${e.pmMarket.toBase58()}`} className="group grid overflow-hidden rounded-2xl border border-stone-200 bg-white transition hover:border-canopy-600/50 md:grid-cols-[1.3fr_1fr]">
      <div className="p-6 md:p-8">
        <p className="text-xs font-medium uppercase tracking-wider text-canopy-600">Economy · in focus</p>
        <h2 className="mt-3 text-2xl font-semibold leading-tight tracking-tight md:text-3xl">{econQuestion(e)}</h2>
        <p className="mt-3 max-w-md text-sm text-stone-600">Settles from the official {countryName(e.country)} figure, checked on-chain. Closes in {countdown(e.closeTs - now)}.</p>
        <span className="mt-6 inline-block rounded-full bg-canopy-600 px-5 py-2.5 text-sm font-medium text-white group-hover:bg-canopy-700">Trade this market</span>
      </div>
      <div className="flex flex-col justify-center gap-3 border-t border-stone-200 bg-canopy-50 p-6 md:border-l md:border-t-0">
        {prices ? (
          <>
            <p className="text-5xl font-semibold tabular-nums text-stone-900">{Math.round(prices.yes * 100)}%</p>
            <p className="text-sm text-stone-600">market-implied chance of Yes</p>
            <div className="mt-2 grid grid-cols-2 gap-2 text-sm font-medium">
              <span className="rounded-lg bg-white px-3 py-2 text-center text-canopy-700 ring-1 ring-canopy-600/30">Yes {cents(prices.yes)}</span>
              <span className="rounded-lg bg-white px-3 py-2 text-center text-red-700 ring-1 ring-red-700/20">No {cents(prices.no)}</span>
            </div>
          </>
        ) : <p className="text-sm text-stone-500">{failed ? "Live price unavailable right now." : "Getting the live price…"}</p>}
      </div>
    </Link>
  );
}

const MORE = [
  { t: "Protect your money", b: "Turn a price you fear into a payout", href: "/protect" },
  { t: "Your local economy", b: "Fuel, inflation and currency where you live", href: "/local" },
  { t: "Predict together", b: "Circles and shared pools with friends", href: "/pools" },
];

export default function Explore() {
  const [q, setQ] = useState("");
  const [today, setToday] = useState(""); // set after mount: the server-rendered date would not match the visitor's locale/time zone
  useEffect(() => setToday(new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })), []);
  const { markets: econ } = useEconMarkets();
  const now = Math.floor(Date.now() / 1000);
  const featured = (econ ?? []).filter((e) => e.status === "OPEN" && e.closeTs > now).sort((a, b) => b.closeTs - a.closeTs)[0];
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="h-5 text-sm text-stone-500">{today}</p>
          <h1 className="text-3xl font-semibold tracking-tight">What&apos;s happening</h1>
        </div>
        <label className="relative w-full md:w-96">
          <span className="sr-only">Search markets</span>
          <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" fill="none" stroke="currentColor" strokeWidth={2}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search gold, inflation, SOL…"
            className="w-full rounded-full border border-stone-300 bg-white py-2.5 pl-9 pr-4 text-sm outline-none focus:border-canopy-600" />
        </label>
      </div>

      <Ticker />
      {featured && !q && <Featured e={featured} />}

      <section>
        <h2 className="mb-3 text-xl font-semibold tracking-tight">{q ? `Results for “${q}”` : "Explore markets"}</h2>
        <MarketsBoard limit={q ? undefined : 9} query={q} />
      </section>

      {!q && (
        <section>
          <h2 className="mb-3 text-xl font-semibold tracking-tight">More than predictions</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {MORE.map((m) => (
              <Link key={m.t} href={m.href} className="rounded-2xl border border-stone-200 bg-white p-5 transition hover:border-canopy-600/50">
                <p className="font-semibold">{m.t}</p>
                <p className="mt-1 text-sm text-stone-500">{m.b}</p>
                <p className="mt-3 text-sm font-medium text-canopy-600">Open →</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
