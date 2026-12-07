import Link from "next/link";
import { CoverDisclosure } from "@/components/Disclosures";
import { Badge } from "@/components/Badge";

const MODULES: { name: string; desc: string; label: "LIVE (devnet)" | "LIVE (mainnet data)" | "SIMULATED" | "ROADMAP"; href?: string }[] = [
  { name: "Cover", desc: "Buy a payout that triggers if a price crosses your threshold at expiry. Settled on-chain from Pyth.", label: "LIVE (devnet)", href: "/explore" },
  { name: "Protect", desc: "Describe your exposure; get a recommended cover with a live AMM quote.", label: "LIVE (devnet)", href: "/protect" },
  { name: "Pools & Circles", desc: "Share protection with family or a co-op through a non-custodial pooled vault and a shareable link.", label: "LIVE (devnet)", href: "/pools" },
  { name: "Guard", desc: "Telegram alerts when price nears your liquidation level or a market settles.", label: "LIVE (devnet)", href: "/guard" },
  { name: "Lock", desc: "Hedge calculator with read-only Phoenix perp market data (mainnet). You place trades on Phoenix yourself.", label: "LIVE (mainnet data)", href: "/lock" },
  { name: "Find protection", desc: "Say what worries you; see open markets, what Canopy can create, or an honest \"not yet\".", label: "LIVE (devnet)", href: "/find" },
  { name: "Existing-market discovery", desc: "List inflation and rate markets from other venues (World). Needs an API key.", label: "ROADMAP" },
  { name: "Protected Perps", desc: "Your perp position, a recommended cover with a live quote, and a Guard alert on one screen.", label: "LIVE (devnet)", href: "/perps" },
];

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="rounded-2xl bg-canopy-900 px-6 py-10 text-white">
        <p className="text-sm uppercase tracking-widest text-canopy-100/80">Economic protection layer</p>
        <h1 className="mt-2 max-w-2xl text-3xl font-semibold leading-tight sm:text-4xl">Protection against the prices you can&apos;t control.</h1>
        <p className="mt-3 max-w-2xl text-canopy-100">
          Fuel, currency, gold, crypto. Canopy lets people and businesses buy a conditional payout if a price moves against them —
          priced by an on-chain AMM, settled by Pyth, on Solana.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/protect" className="rounded-lg bg-white px-4 py-2 font-medium text-canopy-900 hover:bg-canopy-50">Protect a position</Link>
          <Link href="/explore" className="rounded-lg px-4 py-2 font-medium text-white ring-1 ring-white/40 hover:bg-white/10">Explore markets</Link>
        </div>
      </section>
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {MODULES.map((m) => {
          const body = (
            <div className="h-full rounded-xl border border-stone-200 bg-white p-4">
              <div className="flex items-center justify-between"><p className="font-semibold">{m.name}</p><Badge kind={m.label} /></div>
              <p className="mt-1 text-sm text-stone-600">{m.desc}</p>
            </div>
          );
          return m.href ? <Link key={m.name} href={m.href} className="hover:opacity-90">{body}</Link> : <div key={m.name}>{body}</div>;
        })}
      </section>
      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="font-semibold">Why this exists</h2>
        <p className="mt-2 text-sm text-stone-700">
          A transport operator in Lagos lives and dies by diesel prices. Canopy&apos;s oil-linked cover is meant as a <em>proxy</em> for that
          fuel-cost exposure — it pays on a global oil benchmark and does not track Nigerian pump prices. Oil markets are on the roadmap:
          Pyth publishes oil feeds, but none is posted on Solana devnet today, so the live demo uses SOL, BTC, gold and EUR/USD.
        </p>
      </section>
      <CoverDisclosure />
    </div>
  );
}
