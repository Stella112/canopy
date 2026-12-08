import Link from "next/link";
import { DemoWalletButton } from "@/components/DemoWalletButton";
import { HeroPrices } from "@/components/HomeLive";
import { MarketsBoard } from "@/components/MarketsBoard";

const PILLARS = [
  { k: "Predict.", body: "Global events and economic markets. Native markets settle on-chain from Pyth prices and official statistics.", href: "/explore", cta: "Explore markets" },
  { k: "Protect.", body: "Say what hurts you. Canopy quotes the cover from the live AMM, ladders strikes, and links it to your perp.", href: "/protect", cta: "Protect a position" },
  { k: "Connect.", body: "Share markets, pool money in a non-custodial vault, and give your AI read access through the Canopy MCP server.", href: "/connect", cta: "Connect your AI" },
];

export default function Home() {
  return (
    <div className="space-y-16">
      <section className="pt-4 md:pt-10">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-mint">A new way to navigate uncertainty</p>
        <h1 className="mt-4 max-w-3xl text-4xl leading-[1.02] tracking-tight text-ivory lg:text-7xl font-normal">Predict the world.<br />Protect what matters.</h1>
        <p className="mt-5 max-w-xl text-lg text-stone-600">Trade real-world events. Connect predictions to perpetuals. Protect yourself against economic uncertainty.</p>
        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Link href="/explore" className="rounded-full bg-ivory px-5 py-2.5 font-medium text-canvas hover:bg-stone-800">Explore markets</Link>
          <Link href="/connect" className="rounded-full px-5 py-2.5 font-medium text-ivory ring-1 ring-stone-300 hover:bg-stone-100">Connect AI</Link>
          <DemoWalletButton label="No wallet? Try a demo wallet" />
        </div>
        <div className="mt-10 max-w-3xl"><HeroPrices /></div>
      </section>

      <section aria-labelledby="markets-h">
        <div className="mb-4 flex items-end justify-between">
          <h2 id="markets-h" className="text-2xl font-semibold">Markets to watch</h2>
          <Link href="/explore" className="text-sm text-stone-500 hover:text-ivory">View all →</Link>
        </div>
        <MarketsBoard limit={4} />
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

    </div>
  );
}
