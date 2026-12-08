import Link from "next/link";
import { Symbol } from "@/components/Wordmark";
import { HeroPrices } from "@/components/HomeLive";

export const metadata = { title: { absolute: "Canopy — Predict the world. Protect what matters." } };

const d = (ms: number) => ({ animationDelay: `${ms}ms` });

const STEPS = [
  { n: "1", t: "Tell Canopy what worries you", b: "Fuel getting expensive, inflation, SOL falling, a perp near liquidation. In your words, with your numbers." },
  { n: "2", t: "Get a payout that matches", b: "Canopy finds the market that pays if that happens and shows the real price from the AMM. No made-up quotes." },
  { n: "3", t: "If it happens, you get paid", b: "The market settles on-chain from Pyth prices or official statistics. Claim in one tap, or sell early any time." },
];

const WHO = [
  { t: "A transport business", b: "Diesel eats the margin. Oil-linked cover pays when energy prices jump (a proxy, not pump prices; oil is on our roadmap)." },
  { t: "A crypto holder", b: "Hold SOL or BTC and fear a drop. A YES on “below my price” pays $1 per token if it happens." },
  { t: "A family or co-op", b: "Pool money in a shared vault nobody can run off with, vote on cover, split the payout." },
  { t: "A perp trader", b: "See your Phoenix position, its liquidation distance, and the market that offsets part of the loss." },
];

const TRUST = [
  ["Settled by data, not by us", "Prices come from Pyth inside the settlement transaction. Inflation markets use the official figure, checked by the program."],
  ["Your keys, your money", "Pools are non-custodial vaults. Canopy never holds your funds or trades for you."],
  ["Receipts you can verify", "Every settlement gets a post-quantum (ML-DSA-65) signed receipt. Change a digit and it fails."],
  ["Open and honest", "Built on the open-source pm-AMM. Devnet demo with test funds; every feature is labelled live, simulated or roadmap."],
];

const EXAMPLES = [
  { k: "Inflation · UK", q: "CPI above 3.5% in October?", r: "Settled YES · 3.6% (ONS)", c: "text-mint" },
  { k: "Crypto · SOL", q: "SOL below $58.83 at expiry?", r: "Live market · priced by the AMM", c: "text-stone-600" },
  { k: "Metals · Gold", q: "Gold above $3,811?", r: "Smart Cover ladder", c: "text-stone-600" },
];

export default function Landing() {
  return (
    <div className="-mx-4 -my-6 overflow-x-clip md:-mx-8 md:-my-10">
      {/* Ambient background */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <div className="anim-drift absolute -left-40 top-10 h-[36rem] w-[36rem] rounded-full bg-[#3f5a3c] opacity-40 blur-[120px]" />
        <div className="anim-drift absolute -right-40 top-[40%] h-[32rem] w-[32rem] rounded-full bg-[#5a4a32] opacity-30 blur-[120px]" style={d(-6000)} />
      </div>

      <header className="sticky top-0 z-30 border-b border-white/5 bg-canvas/60 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3.5 text-sm md:px-8">
          <Link href="/" className="flex items-center gap-2 text-lg font-semibold"><Symbol />canopy<span className="text-mint">.</span></Link>
          <nav className="ml-6 hidden gap-6 text-stone-500 md:flex">
            <a href="#how" className="hover:text-ivory">How it works</a><a href="#who" className="hover:text-ivory">Who it&apos;s for</a>
            <a href="#trust" className="hover:text-ivory">Trust</a><Link href="/connect" className="hover:text-ivory">Developers</Link>
          </nav>
          <Link href="/app" className="ml-auto rounded-full bg-ivory px-4 py-1.5 font-medium text-canvas transition hover:scale-105">Launch app</Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 md:px-8">
        {/* Hero */}
        <section className="grid items-center gap-14 py-16 md:grid-cols-[1.1fr_1fr] md:py-28">
          <div>
            <p className="anim-fade-up glass inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs text-stone-600"><span className="anim-pulse h-1.5 w-1.5 rounded-full bg-mint" />Live on Solana devnet</p>
            <h1 className="anim-fade-up mt-6 text-5xl leading-[1.02] tracking-tight md:text-7xl" style={d(100)}>Predict the world.<br /><span className="bg-gradient-to-r from-mint via-[#e9f7c9] to-[#d8c59a] bg-clip-text text-transparent">Protect what matters.</span></h1>
            <p className="anim-fade-up mt-6 max-w-lg text-lg leading-relaxed text-stone-600" style={d(200)}>
              Canopy is a prediction market that works like protection. Pick the price or event that would hurt you. If it happens, your position pays out.
            </p>
            <div className="anim-fade-up mt-8 flex flex-wrap gap-3" style={d(300)}>
              <Link href="/app" className="rounded-full bg-ivory px-6 py-3 font-medium text-canvas shadow-[0_0_40px_-10px_rgba(198,239,183,.6)] transition hover:scale-105">Launch app</Link>
              <a href="#how" className="glass rounded-full px-6 py-3 font-medium transition hover:bg-white/10">See how it works</a>
            </div>
          </div>
          <div className="relative">
            <div className="anim-fade-up glass rounded-3xl p-5" style={d(250)}>
              <HeroPrices />
            </div>
            <div className="mt-4 space-y-3 md:absolute md:-bottom-24 md:-left-10 md:mt-0 md:w-72">
              {EXAMPLES.slice(0, 1).map((e) => (
                <div key={e.q} className="anim-fade-up anim-float glass rounded-2xl p-4" style={d(500)}>
                  <p className="text-[11px] uppercase tracking-wider text-stone-500">{e.k}</p>
                  <p className="mt-1 font-medium">{e.q}</p>
                  <p className={`mt-1 text-sm ${e.c}`}>✓ {e.r}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Marquee */}
        <div className="relative left-1/2 w-screen -translate-x-1/2 overflow-hidden border-y border-white/5 py-4">
          <div className="anim-marquee flex w-max gap-12 whitespace-nowrap text-sm text-stone-500">
            {[0, 1].map((k) => (
              <div key={k} className="flex gap-12">
                {["SOL / USD", "BTC / USD", "Gold", "EUR / USD", "UK inflation", "US inflation", "Phoenix perps", "Polymarket via Jupiter", "Non-custodial pools", "Post-quantum receipts"].map((x) => <span key={x}>◆ {x}</span>)}
              </div>
            ))}
          </div>
        </div>

        {/* How */}
        <section id="how" className="scroll-mt-20 py-24">
          <p className="text-sm text-mint">How it works</p>
          <h2 className="mt-3 max-w-2xl text-4xl leading-tight tracking-tight md:text-5xl">Protection that pays out, built from prediction markets.</h2>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <div key={s.n} className="anim-fade-up glass glass-hover rounded-3xl p-6" style={d(i * 120)}>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-mint/15 font-semibold text-mint">{s.n}</span>
                <p className="mt-5 text-lg font-medium">{s.t}</p>
                <p className="mt-2 text-sm leading-relaxed text-stone-500">{s.b}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {EXAMPLES.map((e) => (
              <div key={e.q} className="glass rounded-2xl px-5 py-4">
                <p className="text-[11px] uppercase tracking-wider text-stone-500">{e.k}</p>
                <p className="mt-1 font-medium">{e.q}</p>
                <p className={`mt-1 text-sm ${e.c}`}>{e.r}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Who */}
        <section id="who" className="scroll-mt-20 py-16">
          <p className="text-sm text-mint">Who it&apos;s for</p>
          <h2 className="mt-3 max-w-2xl text-4xl leading-tight tracking-tight md:text-5xl">For anyone exposed to prices they can&apos;t control.</h2>
          <div className="mt-12 grid gap-4 sm:grid-cols-2">
            {WHO.map((w) => (
              <div key={w.t} className="glass glass-hover rounded-3xl p-6">
                <p className="text-xl font-medium">{w.t}</p>
                <p className="mt-2 text-sm leading-relaxed text-stone-500">{w.b}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Trust */}
        <section id="trust" className="scroll-mt-20 py-24">
          <p className="text-sm text-mint">Why you can trust it</p>
          <div className="mt-8 grid gap-x-10 gap-y-10 md:grid-cols-2">
            {TRUST.map(([t, b]) => (
              <div key={t} className="border-t border-white/10 pt-5">
                <p className="text-xl font-medium">{t}</p>
                <p className="mt-2 text-stone-500">{b}</p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="glass relative mb-16 overflow-hidden rounded-[2rem] px-6 py-16 text-center md:py-24">
          <div aria-hidden className="anim-drift absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 rounded-full bg-mint/20 blur-[100px]" />
          <h2 className="relative text-4xl tracking-tight md:text-6xl">Protect what matters.</h2>
          <p className="relative mx-auto mt-4 max-w-md text-stone-600">Try it in a minute with a free demo wallet and test funds. No sign-up.</p>
          <Link href="/app" className="relative mt-8 inline-block rounded-full bg-ivory px-7 py-3 font-medium text-canvas transition hover:scale-105">Launch app</Link>
          <p className="relative mt-10 text-xs text-stone-500">Solana · pm-AMM · Pyth · Phoenix · Jupiter · ML-DSA</p>
        </section>
      </div>
    </div>
  );
}
