import Link from "next/link";
import { CoverDisclosure } from "@/components/Disclosures";
import { DemoWalletButton } from "@/components/DemoWalletButton";
import { HeroPrices, OpenMarkets } from "@/components/HomeLive";

const STEPS = [
  { n: "1", title: "Pick the price that hurts you", body: "SOL, BTC, gold or EUR/USD, the direction you fear, and the level you worry about." },
  { n: "2", title: "Buy cover at the AMM's quote", body: "The premium you see is the pm-AMM's own on-chain quote. Each token pays $1 if your condition is true at expiry." },
  { n: "3", title: "Pyth settles, you claim", body: "At expiry the market settles on-chain from a Pyth price. If it pays, claim in one click." },
];

const WAYS = [
  { title: "Protect yourself", body: "Cover for one price, or a Smart Cover ladder that pays more the further the price moves.", href: "/protect", cta: "Protect a position" },
  { title: "Protect together", body: "A family or co-op funds one non-custodial vault, votes to buy cover, and shares the payout. Invite by link.", href: "/pools", cta: "Start a pool" },
  { title: "Protect a trade", body: "View or enter a perpetual position, compare its payoff with and without cover, and set Telegram risk alerts.", href: "/perps", cta: "Protected Perps" },
];

export default function Home() {
  return (
    <div className="space-y-12">
      <section className="overflow-hidden rounded-2xl bg-canopy-900 text-white">
        <div className="grid gap-8 px-6 py-10 md:grid-cols-5 md:px-10">
          <div className="md:col-span-3">
            <p className="text-xs uppercase tracking-widest text-canopy-100/80">Prediction markets for real-world risk · Solana</p>
            <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-5xl">The world moves. Be prepared.</h1>
            <p className="mt-4 max-w-xl text-canopy-100">
              Explore prediction markets and protect yourself against the prices you can&apos;t control. Explore live crypto, gold and EUR/USD cover markets, priced on-chain and settled by Pyth.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/protect" className="rounded-lg bg-white px-5 py-2.5 font-semibold text-canopy-900 hover:bg-canopy-50">Find my protection</Link>
              <Link href="/explore" className="rounded-lg px-4 py-2.5 font-medium text-white ring-1 ring-white/40 hover:bg-white/10">Explore markets</Link>
            </div>
            <div className="mt-4"><DemoWalletButton dark label="Try free with test funds — no wallet needed" /></div>
          </div>
          <div className="md:col-span-2 md:self-center"><HeroPrices /></div>
        </div>
      </section>

      <OpenMarkets />

      <section className="rounded-2xl border border-canopy-100 bg-canopy-50 p-5 sm:p-7">
        <p className="text-xs font-semibold uppercase tracking-widest text-canopy-700">Better together</p>
        <h2 className="mt-2 text-2xl font-semibold text-canopy-900">Invite your people. Share the risk.</h2>
        <p className="mt-2 max-w-2xl text-sm text-stone-700">Share a market with friends, follow the same risks in a Circle, or vote to buy cover together in a program-controlled Pool. Each group can decide how it participates.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/circle" className="rounded-lg bg-canopy-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-canopy-900">Explore Circles</Link>
          <Link href="/pools" className="rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-canopy-700 ring-1 ring-canopy-600/30">Explore Pools</Link>
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold">How cover works</h2>
        <ol className="mt-3 grid gap-3 sm:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="rounded-xl border border-stone-200 bg-white p-4">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-canopy-600 text-sm font-semibold text-white">{s.n}</span>
              <p className="mt-3 font-medium">{s.title}</p>
              <p className="mt-1 text-sm text-stone-600">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <h2 className="text-lg font-semibold">Three ways to use Canopy</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {WAYS.map((w) => (
            <Link key={w.title} href={w.href} className="group flex flex-col rounded-xl border border-stone-200 bg-white p-5 transition hover:border-canopy-600/40 hover:shadow">
              <p className="font-semibold">{w.title}</p>
              <p className="mt-1 flex-1 text-sm text-stone-600">{w.body}</p>
              <p className="mt-4 text-sm font-medium text-canopy-700 group-hover:underline">{w.cta} →</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="font-semibold">Why this exists</h2>
        <p className="mt-2 text-sm text-stone-700">
          A transport operator in Lagos lives and dies by diesel prices. Canopy&apos;s oil-linked cover is meant as a <em>proxy</em> for that
          fuel-cost exposure: it pays on a global oil benchmark and does not track Nigerian pump prices. Oil markets are on the roadmap:
          Pyth publishes oil feeds, but none is posted on Solana devnet today, so the live demo uses SOL, BTC, gold and EUR/USD.
        </p>
        <p className="mt-3 text-sm text-stone-600">
          Live on devnet: cover markets, Protect, pools and Circles, Guard alerts, Protected Perps. Phoenix market data in Lock is read-only from mainnet.
          Oil and existing-market discovery are on the roadmap. <Link href="/find" className="font-medium text-canopy-700 underline">Find protection</Link> says honestly what fits your risk today.
        </p>
      </section>

      <CoverDisclosure compact />
    </div>
  );
}
