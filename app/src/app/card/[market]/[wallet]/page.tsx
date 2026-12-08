import Link from "next/link";
import { ShareBar } from "@/components/ShareBar";
import { CoverDisclosure } from "@/components/Disclosures";
import { explorerAddr } from "@/lib/canopy";
import { cardData } from "@/lib/card";
import { loadMarket, outcome, position, question } from "@/lib/marketSummary";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ market: string; wallet: string }> }) {
  const { market, wallet } = await params;
  const m = await loadMarket(market);
  if (!m) return { title: "Share card" };
  const c = cardData(m, await position(m, wallet), wallet);
  return { title: `${c.headline} · ${question(m)}`, openGraph: { title: `${c.headline} · Canopy`, description: question(m) } };
}

export default async function CardPage({ params }: { params: Promise<{ market: string; wallet: string }> }) {
  const { market, wallet } = await params;
  const m = await loadMarket(market);
  if (!m) return <p className="rounded-lg bg-stone-100 p-4">Market not found. <Link className="underline" href="/explore">Explore markets</Link></p>;
  const c = cardData(m, await position(m, wallet), wallet);
  const path = `/card/${market}/${wallet}`;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="overflow-hidden rounded-2xl bg-canopy-900 p-6 text-white shadow" style={{ background: "#0b3a25" }}>
        <p className="text-xs uppercase tracking-widest text-emerald-100">{c.kicker}</p>
        <h1 className="mt-2 text-2xl font-semibold">{question(m)}</h1>
        <p className="mt-4 text-3xl font-bold">{c.headline}</p>
        {c.lines.map((l) => <p key={l} className="mt-1 text-sm text-emerald-100">{l}</p>)}
        <p className="mt-4 text-xs text-emerald-200">Read live from Solana devnet: <a className="underline" href={explorerAddr(wallet)} target="_blank" rel="noreferrer">wallet</a> · {outcome(m)}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link href={`/market/${market}`} className="rounded-lg bg-canopy-600 px-4 py-2.5 font-medium text-white hover:bg-canopy-700">What&apos;s your prediction? Open the market</Link>
      </div>
      {!c.empty && <ShareBar path={path} text={`${c.headline}: ${question(m)} (Canopy, devnet)`} title="Share this card" />}
      <CoverDisclosure compact />
    </div>
  );
}
