import Link from "next/link";
import { Badge } from "@/components/Badge";

/** Existing-market discovery (CLAUDE.md §3.1). S6 failed its gate, so this is an honest ROADMAP panel — no market data shown. */
export function ExistingMarkets() {
  return (
    <section className="rounded-xl border border-dashed border-stone-300 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold">Existing markets on other venues</h2>
        <Badge kind="ROADMAP" />
      </div>
      <p className="mt-2 text-stone-600">
        Some risks, like inflation or interest rates, may already have prediction markets on other venues. Canopy&apos;s rule: use an existing market when one fits;
        create a pm-AMM market when none does. Listing them here is not live yet:
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-600">
        <li><b>World</b> (world.xyz) publishes a market API, but it needs an API key we don&apos;t have yet. <a className="underline" href="https://world.xyz" target="_blank" rel="noopener noreferrer">Browse World ↗</a> <span className="text-xs text-stone-400">(not available in the US, UK and other restricted countries)</span></li>
        <li><b>DFlow</b> no longer documents its prediction-market API, so we don&apos;t list its markets.</li>
      </ul>
      <p className="mt-2 text-xs text-stone-500">Details: docs/spikes/S6.md. <Link className="underline" href="/find">Find protection</Link> shows what Canopy can cover today.</p>
    </section>
  );
}
