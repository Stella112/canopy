"use client";
import { use, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/Badge";
import { BuyPanel } from "@/components/BuyPanel";
import { ClaimPanel } from "@/components/ClaimPanel";
import { SellPanel } from "@/components/SellPanel";
import { CoverDisclosure } from "@/components/Disclosures";
import { ShareBar } from "@/components/ShareBar";
import { OpinionPanel } from "@/components/OpinionPanel";
import { MarketHealth } from "@/components/MarketHealth";
import { cents, countdown, useEconMarkets, useNow, useSidePrices } from "@/components/useCanopy";
import { explorerAddr } from "@/lib/canopy";
import { asCover, countryName, econCondition, econQuestion, fmtEcon, fmtPeriod, fmtScaled } from "@/lib/economy";

/** Native economy market (canopy_economy): official figure, attested after trading closes, rule decided on-chain. */
export default function EconomyMarketPage({ params }: { params: Promise<{ market: string }> }) {
  const { market } = use(params);
  const { markets, error } = useEconMarkets(10000);
  const now = useNow();
  const [bought, setBought] = useState(0);
  const e = markets?.find((x) => x.pmMarket.toBase58() === market);
  const m = e ? asCover(e) : null;
  const open = !!e && e.status === "OPEN" && e.closeTs > now;
  const sp = useSidePrices(open ? m : null);
  if (error) return <p className="rounded-lg bg-red-50 p-4 text-red-800">Could not load market: {error}</p>;
  if (!markets) return <p className="text-stone-500">Loading market from devnet…</p>;
  if (!e || !m) return <p className="rounded-lg bg-stone-100 p-4">Market not found. <Link className="underline" href="/explore">Back to markets</Link></p>;
  const thr = fmtEcon(e, e.threshold);
  return (
    <div className="grid gap-6 md:grid-cols-5">
      <section className="space-y-4 md:col-span-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge kind="LIVE (devnet)" />
          <Badge kind={e.status === "RESOLVED" ? "RESOLVED" : e.status === "UNRESOLVED" ? "UNRESOLVED" : open ? "OPEN" : "EXPIRED"}>{open ? "OPEN" : e.status === "OPEN" ? "AWAITING FIGURE" : e.status}</Badge>
          <span className="text-xs text-stone-500">Economy · {countryName(e.country)} · official statistics</span>
        </div>
        <h1 className="text-2xl font-semibold">{econQuestion(e)}</h1>
        {sp && (
          <div className="rounded-xl bg-white p-4 ring-1 ring-stone-200">
            <div className="flex items-end gap-3"><p className="text-4xl font-semibold tabular-nums text-canopy-700">{cents(sp.yes)}</p><p className="pb-1 text-sm text-stone-600">price of YES (pays $1)</p></div>
            <div className="mt-2 flex justify-between text-sm font-medium tabular-nums"><span className="text-canopy-700">YES {cents(sp.yes)}</span><span className="text-stone-700">NO {cents(sp.no)}</span></div>
            <p className="mt-1 text-xs text-stone-500">Live pm-AMM quotes for a $1 buy. With seeded demo liquidity these are market prices, not reliable probabilities.</p>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg bg-white p-3 ring-1 ring-stone-200">
            <p className="text-stone-500">{open ? "Trading closes in" : "Trading closed"}</p>
            <p className="text-lg font-semibold tabular-nums">{open ? countdown(e.closeTs - now) : new Date(e.closeTs * 1000).toLocaleString()}</p>
          </div>
          <div className="rounded-lg bg-white p-3 ring-1 ring-stone-200">
            <p className="text-stone-500">Official figure due by</p>
            <p className="text-lg font-semibold">{new Date(e.resolveDeadline * 1000).toLocaleDateString()}</p>
            <a className="text-xs text-canopy-700 underline" href={e.sourceUrl} target="_blank" rel="noopener noreferrer">Official source ↗</a>
          </div>
        </div>
        {e.status === "RESOLVED" && (
          <div className="rounded-lg bg-canopy-50 p-4 text-sm ring-1 ring-canopy-600/20">
            <p className="font-semibold">{e.yesWon ? "YES" : "NO"} won.</p>
            <p>Published figure {fmtEcon(e, e.attestedValue)} vs threshold {thr} ({e.comparator === 1 ? "above" : "below"} pays YES). Attested {new Date(e.attestedAt * 1000).toUTCString()}.</p>
            <p className="mt-1">Evidence: <a className="underline" href={e.evidenceUrl} target="_blank" rel="noopener noreferrer">{e.evidenceUrl}</a> · hash <code className="text-xs">{e.evidenceHash.slice(0, 16)}…</code></p>
          </div>
        )}
        {e.status === "UNRESOLVED" && <p className="rounded-lg bg-red-50 p-4 text-sm text-red-800">No official figure was attested before the deadline. This market is UNRESOLVED; there is no admin override. You can still redeem matched YES+NO pairs.</p>}
        <details className="group rounded-lg bg-white p-4 text-sm ring-1 ring-stone-200" open>
          <summary className="cursor-pointer list-none font-semibold"><span className="mr-1 inline-block transition group-open:rotate-90">›</span>Resolution rule · official data, attested on-chain</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-stone-700">
            <li>Indicator: {e.indicator}, {countryName(e.country)}, reference period {fmtPeriod(e.period)}, as published by the <a className="underline" href={e.sourceUrl} target="_blank" rel="noopener noreferrer">official source</a>.</li>
            <li>YES pays 1 test-USDC per token if the published figure is <b>{e.comparator === 1 ? "above" : "below"} {thr}</b>. Exactly {thr} pays NO.</li>
            <li>After trading closes, Canopy&apos;s attester submits the published figure with an evidence link and hash. The <b>program</b> compares it with the threshold and settles; the attester can&apos;t pick the side.</li>
            <li>Trust assumption: the attester reports the published figure honestly. Figures and evidence are public on-chain so anyone can check them. There is no dispute window yet.</li>
            <li>If no figure is attested by {new Date(e.resolveDeadline * 1000).toUTCString()}, anyone can mark the market UNRESOLVED.</li>
          </ul>
          <p className="mt-2 text-xs text-stone-500">Rule stored on-chain: <a className="underline" href={explorerAddr(e.address.toBase58())} target="_blank" rel="noreferrer">{e.address.toBase58().slice(0, 8)}…</a> · pm-AMM market <a className="underline" href={explorerAddr(e.pmMarket.toBase58())} target="_blank" rel="noreferrer">{e.pmMarket.toBase58().slice(0, 8)}…</a></p>
        </details>
      </section>
      <aside className="space-y-4 md:col-span-2">
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <h2 className="mb-1 font-semibold">{open ? "Trade" : "Your position"}</h2>
          {open ? <BuyPanel twoSided m={m} condition={econCondition(e)} onBought={() => setBought((n) => n + 1)} /> : <ClaimPanel m={m} />}
          {open && <div className="mt-4 border-t border-stone-100 pt-3"><ClaimPanel m={m} refreshKey={bought} /></div>}
          {open && <div className="mt-4 border-t border-stone-100 pt-3"><SellPanel m={m} refreshKey={bought} onSold={() => setBought((n) => n + 1)} /></div>}
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"><OpinionPanel market={m.pmMarket} /></div>
        <MarketHealth pmMarket={m.pmMarket} open={open} />
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <ShareBar path={`/economy/${market}`} text={`${econQuestion(e)} Trade it on Canopy (devnet).`} title="Share this market" />
        </div>
        <CoverDisclosure compact />
      </aside>
    </div>
  );
}
