"use client";
import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/Badge";
import { CoverDisclosure } from "@/components/Disclosures";
import { countdown, useCoverMarkets, useNow } from "@/components/useCanopy";
import { FEEDS, comparatorWord, fmtPrice } from "@/lib/canopy";

/** Find protection (T3): map a plain-language risk to (1) an open Canopy market, (2) a market Canopy can create, or (3) an honest "not yet". */
type Risk = { key: string; label: string; feed?: string; note: string; lock?: string };
const RISKS: Risk[] = [
  { key: "fuel", label: "Fuel / diesel costs", feed: "BRENT", lock: "WTIOIL", note: "Oil is a proxy for fuel cost; it does not track Nigerian pump prices." },
  { key: "fx", label: "Dollar vs euro", feed: "EURUSD", lock: "EURUSD", note: "For businesses paying or earning in euros." },
  { key: "gold", label: "Gold price", feed: "XAU", lock: "GOLD", note: "Gold-linked savings or costs." },
  { key: "sol", label: "SOL price falling", feed: "SOL", lock: "SOL", note: "Holding SOL, or a SOL-funded treasury." },
  { key: "btc", label: "Bitcoin price falling", feed: "BTC", lock: "BTC", note: "Holding BTC." },
  { key: "inflation", label: "Inflation", note: "No verified Pyth inflation feed. Other venues such as World may list inflation markets — we can't check or list them until we have an API key." },
  { key: "naira", label: "Naira (NGN) weakening", note: "No verified Pyth NGN feed, so Canopy will not create an NGN market." },
];

export default function FindPage() {
  const [sel, setSel] = useState<Risk>(RISKS[0]);
  const { markets } = useCoverMarkets();
  const now = useNow(5000);
  const feed = sel.feed ? FEEDS.find((f) => f.key === sel.feed) : undefined;
  const open = (markets ?? []).filter((m) => m.feed?.key === sel.feed && m.status === "OPEN" && m.expiry > now + 30);

  return (
    <div className="grid gap-6 md:grid-cols-5">
      <section className="space-y-5 md:col-span-3">
        <div>
          <h1 className="text-2xl font-semibold">Find protection</h1>
          <p className="mt-1 text-stone-600">What are you worried about? We&apos;ll show what exists today — and say plainly when nothing does.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {RISKS.map((r) => (
            <button key={r.key} onClick={() => setSel(r)} aria-pressed={sel.key === r.key} className={`rounded-full px-3 py-1.5 text-sm ring-1 ${sel.key === r.key ? "bg-canopy-600 text-white ring-canopy-600" : "bg-white ring-stone-300"}`}>{r.label}</button>
          ))}
        </div>
        <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 text-sm">
          <p className="text-stone-600">{sel.note}</p>

          {feed?.status === "LIVE" && !markets && <p className="text-stone-500">Loading markets…</p>}
          {feed?.status === "LIVE" && markets && open.length > 0 && (
            <div>
              <div className="flex items-center gap-2"><p className="font-medium">Open Canopy markets</p><Badge kind="LIVE (devnet)" /></div>
              <ul className="mt-2 divide-y divide-stone-100">
                {open.map((m) => (
                  <li key={m.address.toBase58()} className="flex items-center justify-between py-2">
                    <span>Pays if {feed.label} is {comparatorWord(m.comparator)} {fmtPrice(m.strike, m.expo)} · {countdown(m.expiry - now)} left</span>
                    <Link className="text-canopy-700 underline" href={`/market/${m.address.toBase58()}`}>Get a quote</Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {feed?.status === "LIVE" && markets && open.length === 0 && (
            <div>
              <div className="flex items-center gap-2"><p className="font-medium">No open market right now — Canopy can create one</p><Badge kind="ROADMAP">Self-serve creation: ROADMAP</Badge></div>
              <p className="mt-1 text-stone-600">The {feed.label} Pyth feed is verified, so a new pm-AMM market can be created for it. On this devnet demo, Canopy&apos;s admin creates markets; asking for one in-app is on the roadmap.</p>
            </div>
          )}
          {feed && feed.status !== "LIVE" && (
            <div>
              <div className="flex items-center gap-2"><p className="font-medium">Canopy cover for this risk</p><Badge kind="ROADMAP" /></div>
              <p className="mt-1 text-stone-600">{"note" in feed && feed.note ? feed.note : "The price feed isn't available on devnet yet."}</p>
            </div>
          )}
          {!feed && (
            <div>
              <div className="flex items-center gap-2"><p className="font-medium">Existing markets elsewhere</p><Badge kind="ROADMAP" /></div>
              <p className="mt-1 text-stone-600">You can browse <a className="underline" href="https://world.xyz" target="_blank" rel="noopener noreferrer">World ↗</a> yourself (not available in the US, UK and other restricted countries). Canopy doesn&apos;t list or trade those markets yet.</p>
            </div>
          )}
          {sel.lock && (
            <p className="border-t border-stone-100 pt-3 text-stone-600">Prefer to hedge the price directly? <Link className="underline" href="/lock">Size a {sel.lock} perp hedge in Lock</Link> <Badge kind="LIVE (mainnet data)">Phoenix data, read-only</Badge></p>
          )}
        </div>
      </section>
      <aside className="space-y-4 md:col-span-2"><CoverDisclosure /></aside>
    </div>
  );
}
