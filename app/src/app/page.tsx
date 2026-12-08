import Link from "next/link";
import { CoverDisclosure } from "@/components/Disclosures";
import { DemoWalletButton } from "@/components/DemoWalletButton";
import { HeroPrices, TogetherSection } from "@/components/HomeLive";
import { MarketsBoard } from "@/components/MarketsBoard";

const STEPS = [
  { n: "1", title: "Pick the price that hurts you", body: "SOL, BTC, gold or EUR/USD, the direction you fear, and the level you worry about." },
  { n: "2", title: "Buy cover at the AMM's quote", body: "The premium you see is the pm-AMM's own on-chain quote. Each token pays $1 if your condition is true at expiry." },
  { n: "3", title: "Pyth settles, you claim", body: "At expiry the market settles on-chain from a Pyth price. If it pays, claim in one click." },
];

const WAYS = [
  { title: "Protect yourself", body: "Cover for one price, or a Smart Cover ladder that pays more the further the price moves.", href: "/protect", cta: "Protect a position" },
  { title: "Protect together", body: "A family or co-op funds one non-custodial vault, votes to buy cover, and shares the payout. Invite by link.", href: "/pools", cta: "Start a pool" },
  { title: "Protect a trade", body: "Enter your perp position, see its payoff with and without cover, and get Telegram alerts near liquidation.", href: "/perps/protected", cta: "Protected Perps" },
];

export default function Home() {
  return (
    <div className="space-y-12">
      <section className="overflow-hidden rounded-2xl bg-canopy-900 text-white">
        <div className="grid gap-6 px-6 py-8 md:grid-cols-5 md:px-10">
          <div className="md:col-span-3">
            <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">Predict the world. Protect what matters.</h1>
            <p className="mt-3 max-w-xl text-canopy-100">Trade real-world predictions, hedge your exposure and participate with friends.</p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link href="/protect" className="rounded-lg bg-white px-5 py-2.5 font-semibold text-canopy-900 hover:bg-canopy-50">Get protected</Link>
              <DemoWalletButton dark label="No wallet? Try a demo wallet" />
            </div>
          </div>
          <div className="md:col-span-2 md:self-center"><HeroPrices /></div>
        </div>
      </section>

      <section aria-labelledby="markets-h">
        <h2 id="markets-h" className="mb-3 text-lg font-semibold">Markets</h2>
        <MarketsBoard limit={6} />
        <p className="mt-3 text-sm"><Link href="/explore" className="font-medium text-canopy-700 underline">All markets and price feeds →</Link></p>
      </section>

      <TogetherSection />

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
          External markets (Polymarket, via Jupiter) are shown read-only and labelled EXTERNAL. Oil is on the roadmap. <Link href="/find" className="font-medium text-canopy-700 underline">Find protection</Link> says honestly what fits your risk today.
        </p>
      </section>

      <CoverDisclosure compact />
    </div>
  );
}
