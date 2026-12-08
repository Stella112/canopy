"use client";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { HeroPrices } from "@/components/HomeLive";
import { MarketsBoard } from "@/components/MarketsBoard";

const WORRIES = [
  { icon: "M12 2v6m0 8v6M4.9 4.9l4.2 4.2m5.8 5.8l4.2 4.2M2 12h6m8 0h6", t: "Prices going up", b: "Inflation and fuel costs where you live", href: "/local" },
  { icon: "M3 7l6 6 4-4 8 8m0 0v-5m0 5h-5", t: "My crypto falling", b: "Get paid if SOL or BTC drops below your price", href: "/protect" },
  { icon: "M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z", t: "My trade getting liquidated", b: "Cover and alerts for a perp position", href: "/perps/protected" },
  { icon: "M8 11a3 3 0 100-6 3 3 0 000 6zm8 0a3 3 0 100-6 3 3 0 000 6zM2 20c0-3 3-5 6-5s6 2 6 5m0-5c1-.6 2-.9 3-.9 3 0 5 2 5 5", t: "Protect together", b: "A shared pot with family or friends", href: "/pools" },
];

export default function Dashboard() {
  const { publicKey } = useWallet();
  return (
    <div className="space-y-12">
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        <div className="anim-drift absolute -left-40 top-20 h-[30rem] w-[30rem] rounded-full bg-[#3f5a3c] opacity-30 blur-[120px]" />
        <div className="anim-drift absolute -right-32 top-[50%] h-[26rem] w-[26rem] rounded-full bg-[#5a4a32] opacity-25 blur-[120px]" style={{ animationDelay: "-6000ms" }} />
      </div>
      <section className="anim-fade-up">
        <p className="text-sm text-stone-500">{publicKey ? "Welcome back" : "Welcome"}</p>
        <h1 className="mt-1 text-3xl tracking-tight md:text-5xl">What do you want to protect?</h1>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {WORRIES.map((w, i) => (
            <Link key={w.t} href={w.href} className="anim-fade-up glass glass-hover group rounded-3xl p-5" style={{ animationDelay: `${i * 80}ms` }}>
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-mint/15 text-mint">
                <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><path d={w.icon} /></svg>
              </span>
              <p className="mt-5 text-lg font-medium">{w.t}</p>
              <p className="mt-1 text-sm text-stone-500">{w.b}</p>
              <p className="mt-4 text-sm text-mint opacity-0 transition group-hover:opacity-100">Start →</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="glass rounded-3xl p-5">
        <HeroPrices />
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-2xl tracking-tight">Popular right now</h2>
          <Link href="/explore" className="text-sm text-stone-500 hover:text-ivory">See all →</Link>
        </div>
        <MarketsBoard limit={4} />
      </section>
    </div>
  );
}
