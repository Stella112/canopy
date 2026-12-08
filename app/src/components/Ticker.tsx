"use client";
import Link from "next/link";
import { FEEDS, fmtPrice, type Feed } from "@/lib/canopy";
import { usePythPrice } from "./useCanopy";

const ASSET: Record<string, string> = { SOL: "/asset/sol", BTC: "/asset/btc", XAU: "/asset/gold" };

function Item({ f }: { f: Feed }) {
  const p = usePythPrice(f, 10000);
  const inner = <><span className="text-stone-500">{f.label}</span><span className="font-semibold tabular-nums text-stone-900">{p ? fmtPrice(p.price, p.expo) : "…"}</span></>;
  return ASSET[f.key]
    ? <Link href={ASSET[f.key]} className="flex shrink-0 items-center gap-2 hover:underline">{inner}</Link>
    : <span className="flex shrink-0 items-center gap-2">{inner}</span>;
}

/** Compact live Pyth ticker (devnet). */
export function Ticker() {
  return (
    <div className="flex items-center gap-6 overflow-x-auto rounded-xl border border-stone-200 bg-white px-4 py-2.5 text-sm [scrollbar-width:none]">
      <span className="flex shrink-0 items-center gap-1.5 text-xs text-stone-500"><span className="anim-pulse h-1.5 w-1.5 rounded-full bg-canopy-600" />Pyth · live</span>
      {FEEDS.filter((f) => f.status === "LIVE").map((f) => <Item key={f.key} f={f} />)}
    </div>
  );
}
