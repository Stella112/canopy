"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge, type BadgeKind } from "@/components/Badge";
import { CoverDisclosure } from "@/components/Disclosures";
import { ShareBar } from "@/components/ShareBar";
import cfg from "@/config/countries.json";
import { fuelExposure } from "@/lib/fuel";
import { EconomyCard } from "@/components/EconomyCard";
import { RequestMarket, requestPath } from "@/components/RequestMarket";
import { useEconMarkets } from "@/components/useCanopy";

type Country = (typeof cfg.countries)[number];
interface Instrument { title: string; body: string; badge: BadgeKind; badgeText?: string; href?: string; cta?: string }

/** What Canopy can honestly offer for this country's risks today. */
function instruments(c: Country): Instrument[] {
  const list: Instrument[] = [
    { title: "Oil-price cover", badge: "ROADMAP", body: "Pyth's oil price isn't published on Solana devnet yet. When it is, oil cover would be a proxy for fuel costs — it tracks a global benchmark, not your local pump price." },
    c.phoenixAllowed
      ? { title: "Oil hedge with a Phoenix WTI perp", badge: "LIVE (mainnet data)", badgeText: "Proxy hedge · you trade on Phoenix", body: "Size a WTI perp hedge for your fuel spend. It offsets moves in a global oil benchmark, not your pump price, and can be liquidated.", href: "/lock?symbol=WTIOIL", cta: "Size an oil hedge" }
      : { title: "Oil hedge with a Phoenix perp", badge: "ROADMAP", badgeText: `Not available in ${c.name}`, body: "Phoenix perps are not offered to people in this country, so Canopy shows no perp trading links here." },
    c.currency === "EUR"
      ? { title: "EUR/USD cover", badge: "LIVE (devnet)", body: "Pays if EUR/USD is past your level at expiry. Settled by Pyth.", href: "/explore", cta: "See currency markets" }
      : c.currency === "USD"
        ? { title: "Local currency cover", badge: "ROADMAP", badgeText: "Not needed for USD", body: "Your costs are already in dollars." }
        : { title: `${c.currency} currency cover`, badge: "ROADMAP", badgeText: "No verified feed", body: `Canopy has no verified Pyth ${c.currency}/USD feed, so it can't create ${c.currency} markets.` },
    { title: "Gold cover", badge: "LIVE (devnet)", body: "For gold-linked savings, stock or income. Settled by Pyth at expiry.", href: "/asset/gold", cta: "Open the gold page" },
  ];
  if (c.jupiterLinkAllowed) list.push({ title: "Inflation and interest-rate markets elsewhere", badge: "LIVE (mainnet data)", badgeText: "Informational, not a hedge", body: "Real-money markets on Fed decisions and other economic events, shown read-only via Jupiter (Polymarket). They don't track your local prices.", href: "/explore", cta: "Browse Economy" });
  return list;
}

const fmt = (n: number, ccy: string) => {
  try { return n.toLocaleString(undefined, { style: "currency", currency: ccy, maximumFractionDigits: 0 }); } catch { return `${ccy} ${n.toFixed(0)}`; }
};

export default function LocalPage() {
  const [code, setCode] = useState("NG");
  const [units, setUnits] = useState("");
  const [price, setPrice] = useState("");
  const [pct, setPct] = useState("10");
  useEffect(() => { const q = new URLSearchParams(window.location.search).get("c")?.toUpperCase(); if (q && cfg.countries.some((c) => c.code === q)) setCode(q); }, []);
  const c = cfg.countries.find((x) => x.code === code)!;
  const { markets: econ } = useEconMarkets();
  const local = (econ ?? []).filter((e) => e.country === c.code);
  const words = (t: string) => t.toLowerCase().split(/\W+/).filter((w) => w.length > 2);
  const hasMarket = (topic: string) => local.some((e) => words(topic).some((w) => e.indicator.toLowerCase().includes(w)));
  const r = fuelExposure({ units: Number(units), pricePerUnit: Number(price), increasePct: Number(pct) });
  const unit = c.fuelUnit;

  return (
    <div className="grid gap-6 md:grid-cols-5">
      <section className="space-y-5 md:col-span-3">
        <div>
          <h1 className="text-2xl font-semibold">Canopy Local</h1>
          <p className="mt-1 text-stone-600">Your country, your costs, in your currency. Canopy doesn&apos;t guess local prices: you type your own, and we show what can actually protect you today.</p>
        </div>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Country">
          {cfg.countries.map((x) => (
            <button key={x.code} role="radio" aria-checked={code === x.code} onClick={() => setCode(x.code)}
              className={`rounded-full px-3 py-1 text-sm ring-1 ${code === x.code ? "bg-stone-900 text-white ring-stone-900" : "bg-white ring-stone-300 hover:bg-stone-100"}`}>{x.name}</button>
          ))}
        </div>

        <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex items-center gap-2"><h2 className="font-semibold">Fuel cost calculator</h2><Badge kind="YOUR INPUT" /></div>
          <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <label>{unit === "gallon" ? "Gallons" : "Litres"} per month<input inputMode="decimal" value={units} onChange={(e) => setUnits(e.target.value)} placeholder="e.g. 1200" className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" /></label>
            <label>Your price per {unit} ({c.currency})<input inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="what you pay today" className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" /></label>
            <label>If the price rises by (%)<input inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value)} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" /></label>
          </div>
          {r ? (
            <dl className="grid grid-cols-3 gap-3 rounded-lg bg-stone-50 p-3 text-sm">
              <div><dt className="text-stone-500">You spend now</dt><dd className="font-semibold tabular-nums">{fmt(r.monthlyCost, c.currency)}/mo</dd></div>
              <div><dt className="text-stone-500">Extra per month</dt><dd className="font-semibold tabular-nums text-red-700">{fmt(r.extraPerMonth, c.currency)}</dd></div>
              <div><dt className="text-stone-500">Extra per year</dt><dd className="font-semibold tabular-nums text-red-700">{fmt(r.extraPerYear, c.currency)}</dd></div>
            </dl>
          ) : <p className="text-sm text-stone-500">Enter how much fuel you buy and what you pay. Your numbers stay in your browser.</p>}
          <p className="text-xs text-stone-500">Simple arithmetic on your own numbers: {unit}s × price × % change. Canopy has no local pump price, exchange rate or oil-to-pump conversion, and doesn&apos;t invent one.</p>
        </div>

        <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{c.name} economy markets</h2><Badge kind="LIVE (devnet)">Canopy Economy · official data</Badge></div>
          <p className="text-sm text-stone-600">Markets on official {c.name} figures, settled on-chain from the published number. Anyone, anywhere can take part where eligible.</p>
          {local.length > 0 && <div className="grid gap-3 sm:grid-cols-2">{local.map((e) => <EconomyCard key={e.address.toBase58()} e={e} prices />)}</div>}
          <ul className="divide-y divide-stone-100 text-sm">
            {c.opportunities.map((t) => (
              <li key={t} className="flex items-center justify-between gap-2 py-2">
                <span>{t}</span>
                {hasMarket(t) ? <span className="text-xs font-medium text-canopy-700">Market live ↑</span>
                  : <Link className="text-xs font-medium text-canopy-700 underline" href={requestPath(`${c.name}: ${t} market`, c.code)}>No market yet · request it</Link>}
              </li>
            ))}
          </ul>
          <p className="text-xs text-stone-500">A market opens only where the official source and its settlement are verified. Requests are links you share; Canopy stores nothing.</p>
        </div>

        <div className="space-y-3">
          <h2 className="font-semibold">What can protect you in {c.name} today</h2>
          {instruments(c).map((i) => (
            <div key={i.title} className="rounded-xl border border-stone-200 bg-white p-4 text-sm">
              <div className="flex flex-wrap items-center gap-2"><p className="font-medium">{i.title}</p><Badge kind={i.badge}>{i.badgeText}</Badge></div>
              <p className="mt-1 text-stone-600">{i.body}</p>
              {i.href && <Link className="mt-2 inline-block font-medium text-canopy-700 underline" href={i.href}>{i.cta} →</Link>}
            </div>
          ))}
        </div>
      </section>

      <aside className="space-y-4 md:col-span-2">
        <div className="rounded-xl border border-stone-200 bg-white p-4 text-sm">
          <h2 className="font-semibold">Risks people in {c.name} tell us about</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-700">{c.risks.map((x) => <li key={x}>{x}</li>)}</ul>
          <h3 className="mt-4 font-semibold">Official data</h3>
          <ul className="mt-2 space-y-1">{c.sources.map((s) => <li key={s.url}><a className="text-canopy-700 underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.label} ↗</a></li>)}</ul>
          <p className="mt-2 text-xs text-stone-500">Check your local price here; Canopy doesn&apos;t copy or republish these figures.</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4"><RequestMarket country={c.code} suggestions={c.opportunities.map((t) => `${c.name}: ${t}`)} /></div>
        <div className="rounded-xl border border-stone-200 bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold">Share with your co-op or family</h2>
          <ShareBar path={`/local?c=${c.code}`} text={`Fuel and currency risk in ${c.name}: what can protect us? Canopy Local (devnet demo)`} />
        </div>
        <CoverDisclosure />
      </aside>
    </div>
  );
}
