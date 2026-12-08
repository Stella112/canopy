import Link from "next/link";
import { DemoWalletButton } from "@/components/DemoWalletButton";
import { HeroPrices, TogetherSection } from "@/components/HomeLive";
import { MarketsBoard } from "@/components/MarketsBoard";

const PILLARS = [
  { k: "Predict.", body: "Global events and economic markets. Native markets settle on-chain from Pyth prices and official statistics.", href: "/explore", cta: "Explore markets" },
  { k: "Protect.", body: "Say what hurts you. Canopy quotes the cover from the live AMM, ladders strikes, and links it to your perp.", href: "/protect", cta: "Protect a position" },
  { k: "Connect.", body: "Share markets, pool money in a non-custodial vault, and give your AI read access through the Canopy MCP server.", href: "/connect", cta: "Connect your AI" },
];

const STEPS = [
  { n: "01", title: "Pick the price that hurts you", body: "SOL, BTC, gold, EUR/USD or an official figure like inflation, and the level you worry about." },
  { n: "02", title: "Buy at the AMM's quote", body: "The premium is the pm-AMM's own on-chain quote. Each token pays 1 test-USDC if your condition is true." },
  { n: "03", title: "Settled on-chain, you claim", body: "Pyth or attested official data settles the market. Sell early any time, or claim in one click." },
];

export default function Home() {
  return (
    <div className="space-y-16">
      <section className="pt-4 md:pt-10">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-mint">A new way to navigate uncertainty</p>
        <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.05] tracking-tight text-ivory lg:text-6xl">Predict the world.<br />Protect what matters.</h1>
        <p className="mt-5 max-w-xl text-lg text-stone-600">Trade real-world events. Connect predictions to perpetuals. Protect yourself against economic uncertainty.</p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link href="/explore" className="rounded-lg bg-mint px-5 py-2.5 font-semibold text-canvas hover:bg-canopy-700">Explore markets</Link>
          <Link href="/connect" className="rounded-lg px-5 py-2.5 font-medium text-ivory ring-1 ring-stone-300 hover:bg-stone-100">Connect AI</Link>
          <DemoWalletButton label="No wallet? Try a demo wallet" />
        </div>
        <div className="mt-10 max-w-3xl"><HeroPrices /></div>
      </section>

      <section className="grid gap-px overflow-hidden rounded-xl border border-stone-200 bg-stone-200 sm:grid-cols-3">
        {PILLARS.map((p) => (
          <Link key={p.k} href={p.href} className="group flex flex-col bg-canvas p-6 transition hover:bg-stone-50">
            <p className="text-2xl font-semibold tracking-tight">{p.k}</p>
            <p className="mt-2 flex-1 text-sm text-stone-500">{p.body}</p>
            <p className="mt-5 text-sm font-medium text-mint group-hover:underline">{p.cta} →</p>
          </Link>
        ))}
      </section>

      <section aria-labelledby="markets-h">
        <div className="mb-4 flex items-end justify-between">
          <h2 id="markets-h" className="text-2xl font-semibold">Markets to watch</h2>
          <Link href="/explore" className="text-sm text-stone-500 hover:text-ivory">View all →</Link>
        </div>
        <MarketsBoard limit={6} />
      </section>

      <TogetherSection />

      <section>
        <h2 className="text-2xl font-semibold">How it works</h2>
        <ol className="mt-5 grid gap-8 sm:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="border-t border-stone-300 pt-4">
              <span className="font-mono text-xs text-mint">{s.n}</span>
              <p className="mt-2 font-medium">{s.title}</p>
              <p className="mt-1 text-sm text-stone-500">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-stone-200 pt-8">
        <h2 className="text-2xl font-semibold">Why this exists</h2>
        <p className="mt-3 max-w-3xl text-stone-600">
          A transport operator in Lagos lives and dies by diesel prices. Canopy&apos;s oil-linked cover is meant as a <em>proxy</em> for that
          fuel-cost exposure: it pays on a global oil benchmark and does not track Nigerian pump prices. Oil markets are on the roadmap:
          Pyth publishes oil feeds, but none is posted on Solana devnet today, so the live demo uses SOL, BTC, gold, EUR/USD and official inflation figures.
        </p>
        <p className="mt-3 max-w-3xl text-sm text-stone-500">
          External markets (Polymarket, via Jupiter) are read-only and labelled EXTERNAL. Phoenix data is read-only; Canopy places no perp orders.{" "}
          <Link href="/find" className="font-medium text-mint underline">Find protection</Link> says honestly what fits your risk today.
        </p>
      </section>
    </div>
  );
}
