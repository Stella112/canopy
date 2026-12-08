"use client";
import { use, useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { ShareBar } from "@/components/ShareBar";
import Link from "next/link";
import { Badge } from "@/components/Badge";
import { BuyPanel } from "@/components/BuyPanel";
import { ClaimPanel } from "@/components/ClaimPanel";
import { CoverDisclosure } from "@/components/Disclosures";
import { statusKind } from "@/components/MarketCard";
import { countdown, useCoverMarket, useNow, usePythPrice } from "@/components/useCanopy";
import { canopySeeded, comparatorWord, explorerAddr, fmtPrice, ruleText } from "@/lib/canopy";

export default function MarketPage({ params }: { params: Promise<{ address: string }> }) {
  const { address } = use(params);
  const { market: m, error } = useCoverMarket(address);
  const price = usePythPrice(m?.feed);
  const now = useNow();
  const [bought, setBought] = useState(0);
  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const [byCanopy, setByCanopy] = useState<boolean | null>(null);
  const pm = m?.pmMarket.toBase58();
  useEffect(() => { if (pm) canopySeeded(connection, m!.pmMarket).then(setByCanopy).catch(() => setByCanopy(null)); }, [connection, pm]); // eslint-disable-line react-hooks/exhaustive-deps
  if (error) return <p className="rounded-lg bg-red-50 p-4 text-red-800">Could not load market: {error}</p>;
  if (m === undefined) return <p className="text-stone-500">Loading market from devnet…</p>;
  if (m === null) return <p className="rounded-lg bg-stone-100 p-4">Market not found. <Link className="underline" href="/explore">Back to explore</Link></p>;
  const kind = statusKind(m, now);
  return (
    <div className="grid gap-6 md:grid-cols-5">
      <section className="space-y-4 md:col-span-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge kind="LIVE (devnet)" /><Badge kind={kind} />
          <span className="text-xs text-stone-500">{m.feed?.category}</span>
        </div>
        <h1 className="text-2xl font-semibold">
          {m.feed?.label ?? "Price"} {comparatorWord(m.comparator)} {fmtPrice(m.strike, m.expo)} at expiry?
        </h1>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg bg-white p-3 ring-1 ring-stone-200">
            <p className="text-stone-500">Pyth price now</p>
            <p className="text-lg font-semibold tabular-nums">{price ? fmtPrice(price.price, price.expo) : "…"}</p>
            {price && <p className="text-xs text-stone-500">± {fmtPrice(price.conf, price.expo)} · {Math.max(0, Math.floor(Date.now() / 1000) - price.publishTime)}s ago</p>}
          </div>
          <div className="rounded-lg bg-white p-3 ring-1 ring-stone-200">
            <p className="text-stone-500">{kind === "OPEN" ? "Expires in" : "Expired"}</p>
            <p className="text-lg font-semibold tabular-nums">{kind === "OPEN" ? countdown(m.expiry - now) : new Date(m.expiry * 1000).toLocaleTimeString()}</p>
            <p className="text-xs text-stone-500">{new Date(m.expiry * 1000).toUTCString()}</p>
          </div>
        </div>
        {(m.status === "RESOLVED" || m.status === "ADMIN_RESOLVED") && (
          <div className="rounded-lg bg-canopy-50 p-4 text-sm ring-1 ring-canopy-600/20">
            <p className="font-semibold">{m.yesWon ? "YES" : "NO"} won.</p>
            {m.status === "RESOLVED" ? (
              <p>Settled on-chain from Pyth: price {fmtPrice(m.resolvedPrice, m.expo)} ± {fmtPrice(m.resolvedConf, m.expo)}, published {new Date(m.resolvedPublishTime * 1000).toUTCString()}.</p>
            ) : <p>No valid Pyth price arrived in the window; a human resolved this escalated market.</p>}
          </div>
        )}
        {m.status === "UNRESOLVED" && <p className="rounded-lg bg-red-50 p-4 text-sm text-red-800">No valid Pyth price arrived inside the resolution window. This market is UNRESOLVED and has been escalated to a human.</p>}
        <div className="rounded-lg bg-white p-4 text-sm ring-1 ring-stone-200">
          <h2 className="font-semibold">Resolution rule</h2>
          <p className="mt-1 text-stone-700">{ruleText(m)}</p>
          <p className="mt-2 text-xs text-stone-500">
            Rule stored on-chain: <a className="underline" href={explorerAddr(m.address.toBase58())} target="_blank" rel="noreferrer">{m.address.toBase58().slice(0, 8)}…</a> ·
            pm-AMM market <a className="underline" href={explorerAddr(m.pmMarket.toBase58())} target="_blank" rel="noreferrer">{m.pmMarket.toBase58().slice(0, 8)}…</a>
          </p>
        </div>
        <p className="text-xs text-stone-500">
          {byCanopy === true && "Liquidity on the other side of this market is seed liquidity provided by Canopy (test-USDC), not other users."}
          {byCanopy === false && "This market was created and seeded by a Canopy user, not by Canopy. Liquidity is that user's test-USDC."}
        </p>
      </section>
      <aside className="space-y-4 md:col-span-2">
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 font-semibold">{kind === "OPEN" ? "Buy cover (YES)" : "Your position"}</h2>
          {kind === "OPEN" ? <BuyPanel m={m} onBought={() => setBought((n) => n + 1)} /> : <ClaimPanel m={m} />}
          {kind === "OPEN" && <div className="mt-4 border-t border-stone-100 pt-3"><ClaimPanel m={m} refreshKey={bought} /></div>}
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <ShareBar path={`/market/${address}`} text={`${m.feed?.label ?? "Price"} ${comparatorWord(m.comparator)} ${fmtPrice(m.strike, m.expo)} at expiry? Cover pays $1 per token if YES. Buy yours on Canopy (devnet).`} title="Share this market" />
          {publicKey && (
            <Link href={`/card/${address}/${publicKey.toBase58()}`} className="mt-3 inline-block text-sm font-medium text-canopy-700 underline">
              Make a share card of my position →
            </Link>
          )}
        </div>
        <CoverDisclosure compact />
      </aside>
    </div>
  );
}
