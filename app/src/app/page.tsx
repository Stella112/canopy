import Link from "next/link";
import { Symbol } from "@/components/Wordmark";
import { HeroPrices } from "@/components/HomeLive";

export const metadata = { title: { absolute: "Canopy — Predict the world. Protect what matters." } };

const SECTIONS = [
  { id: "predict", k: "Predict", title: "Markets on the things that move your money.", body: "Crypto, gold and currencies settled on-chain from Pyth prices, and inflation markets settled from official statistics. Buy YES or NO, sell any time before settlement.", href: "/explore", cta: "Explore markets" },
  { id: "protect", k: "Protect", title: "Turn a fear into a payout.", body: "Say what hurts you and by how much. Canopy finds the market that pays at that price, quotes it live from the AMM, ladders strikes, and links it to your Phoenix perp.", href: "/protect", cta: "Protect a position" },
  { id: "connect", k: "Connect", title: "Bring your friends, and your AI.", body: "Share markets, pool money in a non-custodial vault, and give any MCP assistant read access to Canopy. Settlements come with post-quantum signed receipts.", href: "/connect", cta: "Connect your AI" },
];

export default function Landing() {
  return (
    <div className="-mx-4 -my-6 md:-mx-8 md:-my-10">
      {/* Banner */}
      <div className="relative left-1/2 w-screen -translate-x-1/2 overflow-hidden bg-[radial-gradient(ellipse_at_70%_20%,#3b4a3a_0%,#25221f_55%,#1b1917_100%)] px-4 pb-6 pt-24 md:px-8 md:pt-40">
        <Symbol className="pointer-events-none absolute -right-16 -top-10 h-[28rem] w-[28rem] opacity-[0.07]" />
        <div className="mx-auto flex max-w-6xl items-baseline gap-4">
          <span className="text-5xl font-semibold tracking-tight md:text-6xl">canopy</span>
          <span className="text-3xl font-light text-stone-600 md:text-5xl">predict &amp; protect</span>
        </div>
      </div>
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-canvas/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3 text-sm md:px-8">
          <a href="#predict" className="text-stone-500 hover:text-ivory">Predict</a>
          <a href="#protect" className="text-stone-500 hover:text-ivory">Protect</a>
          <a href="#connect" className="hidden text-stone-500 hover:text-ivory sm:inline">Connect</a>
          <Link href="/shield" className="hidden text-stone-500 hover:text-ivory sm:inline">Security</Link>
          <Link href="/app" className="ml-auto rounded-full bg-ivory px-4 py-1.5 font-medium text-canvas hover:bg-stone-800">Launch app</Link>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 md:px-8">
        {/* Hero */}
        <section className="grid items-center gap-12 py-16 md:grid-cols-2 md:py-24">
          <div>
            <p className="text-sm text-stone-500">Live on Solana devnet · test funds</p>
            <h1 className="mt-4 text-5xl leading-[1.02] tracking-tight md:text-7xl">Predict the world. Protect what matters.</h1>
            <p className="mt-6 max-w-md text-lg text-stone-600">Canopy brings prediction markets, perps and your own economic risks together, so you can hedge the prices you can&apos;t control.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/app" className="rounded-full bg-ivory px-6 py-3 font-medium text-canvas hover:bg-stone-800">Launch app</Link>
              <Link href="/connect" className="rounded-full px-6 py-3 font-medium ring-1 ring-stone-300 hover:bg-stone-100">Connect your AI</Link>
            </div>
          </div>
          {/* App preview with live data */}
          <div className="rounded-2xl border border-stone-200 bg-surface shadow-2xl shadow-black/40">
            <div className="flex items-center gap-3 border-b border-stone-200 px-4 py-3 text-xs">
              <span className="font-semibold text-ivory">canopy</span><span className="text-stone-500">Markets</span>
              <span className="ml-auto flex gap-1.5"><i className="h-2 w-2 rounded-full bg-stone-300" /><i className="h-2 w-2 rounded-full bg-stone-300" /><i className="h-2 w-2 rounded-full bg-stone-300" /></span>
            </div>
            <div className="flex gap-4 border-b border-stone-200 px-4 py-2 text-xs text-stone-500">
              <span className="text-ivory">Markets</span><span>Perps</span><span>Protect</span><span>Together</span><span>Portfolio</span>
            </div>
            <div className="p-4"><HeroPrices /></div>
          </div>
        </section>

        {SECTIONS.map((s) => (
          <section key={s.id} id={s.id} className="grid scroll-mt-16 gap-6 border-t border-stone-200 py-16 md:grid-cols-3">
            <p className="text-sm text-mint">{s.k}</p>
            <div className="md:col-span-2">
              <h2 className="text-3xl leading-tight tracking-tight md:text-4xl">{s.title}</h2>
              <p className="mt-4 max-w-xl text-stone-600">{s.body}</p>
              <Link href={s.href} className="mt-6 inline-block text-sm font-medium underline underline-offset-4 hover:text-mint">{s.cta} →</Link>
            </div>
          </section>
        ))}

        <section className="border-t border-stone-200 py-16 text-center">
          <h2 className="text-4xl tracking-tight md:text-5xl">A safer way through uncertainty.</h2>
          <Link href="/app" className="mt-8 inline-block rounded-full bg-ivory px-6 py-3 font-medium text-canvas hover:bg-stone-800">Launch app</Link>
          <p className="mt-8 text-xs text-stone-500">Built on Solana · pm-AMM · Pyth · Phoenix · Jupiter · ML-DSA</p>
        </section>
      </div>
    </div>
  );
}
