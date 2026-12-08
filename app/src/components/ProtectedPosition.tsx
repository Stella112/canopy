"use client";
// Moved from app/perps/page.tsx so asset pages can reuse it.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useWallet } from "@solana/wallet-adapter-react";
import { Badge } from "@/components/Badge";
import { BuyPanel } from "@/components/BuyPanel";
import { CoverDisclosure, GuardDisclosure } from "@/components/Disclosures";
import { GuardLink } from "@/components/GuardLink";
import { PayoffChart } from "@/components/PayoffChart";
import { PriceText } from "@/components/PriceText";
import { ShareBar } from "@/components/ShareBar";
import { countdown, useCoverMarkets, useNow, usePythPriceStatus } from "@/components/useCanopy";
import { FEEDS, comparatorWord, fmtPrice, toNum } from "@/lib/canopy";
import { PHOENIX_FOR_FEED, fetchTraderState, flattenPositions, type PhoenixPosition } from "@/lib/phoenix";
import { distanceText } from "@/lib/hedge";

type Source = { kind: "phoenix"; pos: PhoenixPosition } | { kind: "manual" };
const feedForSymbol = (sym: string) => Object.entries(PHOENIX_FOR_FEED).find(([, s]) => s === sym)?.[0];

/** Protected Perps (T3): position (Phoenix read-only, or user-entered) + recommended Cover (live AMM quote) + Guard alert.
 *  `lockFeed` pins the asset (asset pages); otherwise the user picks it. */
export function ProtectedPosition({ lockFeed, initialFeed }: { lockFeed?: string; initialFeed?: string }) {
  const { publicKey } = useWallet();
  const live = FEEDS.filter((f) => f.status === "LIVE" && PHOENIX_FOR_FEED[f.key]);
  const [phx, setPhx] = useState<{ positions: PhoenixPosition[]; state: string } | null>(null);
  const [phxErr, setPhxErr] = useState<string | null>(null);
  const [src, setSrc] = useState<Source>({ kind: "manual" });
  const [feedKey, setFeedKey] = useState(lockFeed ?? (live.some((f) => f.key === initialFeed) ? initialFeed! : live[0].key));
  const [side, setSide] = useState<"L" | "S">("L");
  const [size, setSize] = useState("10");
  const [entry, setEntry] = useState("");
  const [liq, setLiq] = useState("");

  useEffect(() => {
    if (!publicKey) { setPhx(null); return; }
    setPhxErr(null);
    fetchTraderState(publicKey.toBase58())
      .then((r) => setPhx({ positions: flattenPositions(r).filter((p) => feedForSymbol(p.symbol) && (!lockFeed || feedForSymbol(p.symbol) === lockFeed)), state: r.snapshot?.capabilities?.state ?? "unknown" }))
      .catch((e) => setPhxErr(e.message));
  }, [publicKey]);

  const usePos = (p: PhoenixPosition) => {
    setSrc({ kind: "phoenix", pos: p });
    setFeedKey(feedForSymbol(p.symbol)!); setSide(p.side);
    if (p.size != null) setSize(String(p.size));
    if (p.entry != null) setEntry(String(p.entry));
    setLiq(p.liq != null ? String(p.liq) : "");
  };

  const feed = live.find((f) => f.key === feedKey)!;
  const { price: pp, error: ppErr } = usePythPriceStatus(feed);
  const price = pp ? toNum(pp.price, pp.expo) : null;
  const liqNum = Number(liq) > 0 ? Number(liq) : null;
  const { markets } = useCoverMarkets();
  const now = useNow(5000);

  const rec = useMemo(() => {
    const cmp = side === "L" ? 0 : 1; // long hurts below → BELOW cover; short hurts above → ABOVE cover
    const open = (markets ?? []).filter((m) => m.feed?.key === feedKey && m.comparator === cmp && m.status === "OPEN" && m.expiry > now + 30);
    const ref = liqNum ?? price ?? 0;
    return [...open].sort((a, b) => Math.abs(toNum(a.strike, a.expo) - ref) - Math.abs(toNum(b.strike, b.expo) - ref) || a.expiry - b.expiry)[0] ?? null;
  }, [markets, feedKey, side, liqNum, price, now]);

  const notional = price != null && Number(size) > 0 ? price * Number(size) : null;

  return (
    <div className="grid gap-6 md:grid-cols-5">
      <section className="space-y-5 md:col-span-3">
        {!lockFeed && (
          <div>
            <h1 className="text-2xl font-semibold">Protected Perps</h1>
            <p className="mt-1 text-stone-600">Your perp position, a cover that pays if the price ends past your danger level, and an alert before it gets there — on one screen.</p>
          </div>
        )}

        <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">1 · Your position</h2>
            {src.kind === "phoenix" ? <Badge kind="LIVE (mainnet data)">Read from Phoenix (mainnet, read-only)</Badge> : <Badge kind="YOUR INPUT">Your position, entered by you (not read from Phoenix)</Badge>}
          </div>
          {!publicKey && <p className="text-sm text-stone-500">Connect a wallet to look up your Phoenix positions, or enter one below.</p>}
          {phxErr && <p className="text-sm text-red-700">Phoenix lookup failed: {phxErr}</p>}
          {phx && !phx.positions.length && <p className="text-sm text-stone-500">No Phoenix {lockFeed ? PHOENIX_FOR_FEED[lockFeed] : "SOL/BTC/GOLD/EURUSD"} positions for this wallet (Phoenix account: {phx.state}). Enter one below.</p>}
          {phx && phx.positions.map((p) => (
            <button key={`${p.subaccount}-${p.symbol}`} onClick={() => usePos(p)} className="mr-2 rounded-lg px-3 py-1.5 text-sm ring-1 ring-indigo-300 hover:bg-indigo-50">
              Use {p.side === "L" ? "long" : "short"} {p.size ?? "?"} {p.symbol}{p.liq != null ? ` · liq ${p.liq}` : ""}
            </button>
          ))}
          {!lockFeed && <div className="flex flex-wrap gap-2">
            {live.map((f) => (
              <button key={f.key} onClick={() => { setFeedKey(f.key); setSrc({ kind: "manual" }); }} aria-pressed={feedKey === f.key} className={`rounded-full px-3 py-1 text-sm ring-1 ${feedKey === f.key ? "bg-canopy-600 text-white ring-canopy-600" : "bg-white ring-stone-300"}`}>{f.label}</button>
            ))}
          </div>}
          <div className="flex gap-2">
            {(["L", "S"] as const).map((s) => (
              <button key={s} onClick={() => { setSide(s); setSrc({ kind: "manual" }); }} aria-pressed={side === s} className={`rounded-lg px-3 py-1.5 text-sm ring-1 ${side === s ? "bg-canopy-600 text-white ring-canopy-600" : "bg-white ring-stone-300"}`}>{s === "L" ? "Long" : "Short"}</button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-3 text-sm">
            <label>Size ({PHOENIX_FOR_FEED[feedKey]})<input inputMode="decimal" value={size} onChange={(e) => { setSize(e.target.value); setSrc({ kind: "manual" }); }} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" /></label>
            <label>Entry<input inputMode="decimal" value={entry} onChange={(e) => { setEntry(e.target.value); setSrc({ kind: "manual" }); }} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" /></label>
            <label>Liquidation<input inputMode="decimal" value={liq} onChange={(e) => { setLiq(e.target.value); setSrc({ kind: "manual" }); }} className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 tabular-nums" /></label>
          </div>
          <p className="text-sm text-stone-600">
            Pyth {feed.label}: <PriceText price={pp} error={ppErr} />
            {notional != null && <> · position ≈ ${notional.toLocaleString("en-US", { maximumFractionDigits: 0 })}</>}
            {price != null && liqNum != null && <> · {distanceText(side, price, liqNum)}</>}
          </p>
        </div>

        <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="font-semibold">2 · Recommended cover</h2>
          {!markets && <p className="text-sm text-stone-500">Loading markets…</p>}
          {markets && !rec && <p className="text-sm text-stone-600">No open {feed.label} market pays when the price {side === "L" ? "falls" : "rises"} right now. <Link className="underline" href="/explore">Browse markets</Link>.</p>}
          {rec && (
            <div className="space-y-1 text-sm">
              <div className="flex items-center gap-2"><Badge kind="LIVE (devnet)" /><span className="text-stone-500">expires in {countdown(rec.expiry - now)}</span></div>
              <p className="text-base font-medium">Pays 1 test-USDC per YES if {feed.label} is {comparatorWord(rec.comparator)} {fmtPrice(rec.strike, rec.expo)} at expiry.</p>
              {liqNum != null && <p className="text-stone-600">Closest strike to your liquidation price ({liqNum}). The premium below is the live AMM quote.</p>}
              <p className="text-stone-600">It pays on the price <b>at expiry</b>; it does not stop a liquidation that happens before then.</p>
              <Link className="text-canopy-700 underline" href={`/market/${rec.address.toBase58()}`}>Market details and settlement rule</Link>
            </div>
          )}
        </div>

        {rec && price != null && (
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <PayoffChart m={rec} side={side} size={Number(size)} entry={Number(entry) > 0 ? Number(entry) : price} liq={liqNum} spot={price} />
            {!(Number(entry) > 0) && <p className="mt-1 text-xs text-stone-500">No entry price entered — using today&apos;s Pyth price as the entry.</p>}
          </div>
        )}

        <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex items-center gap-2"><h2 className="font-semibold">3 · Guard alert</h2><Badge kind="LIVE (devnet)" /></div>
          <GuardLink feed={feed.key} side={side} liq={liqNum} price={price} />
          <p className="text-xs text-stone-500">Want to offset the price risk itself? <Link className="underline" href="/lock">Size a hedge in Lock</Link>.</p>
        </div>
      </section>
      <aside className="space-y-4 md:col-span-2">
        {rec && <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm"><h2 className="mb-3 font-semibold">Buy this cover</h2><BuyPanel key={rec.address.toBase58()} m={rec} /></div>}
        {rec && (
          <div className="rounded-xl border border-stone-200 bg-white p-4 text-sm">
            <ShareBar title="Share this plan" path={`/market/${rec.address.toBase58()}`}
              text={`My protection plan: cover that pays if ${feed.label} is ${comparatorWord(rec.comparator)} ${fmtPrice(rec.strike, rec.expo)} at expiry. Canopy (devnet)`} />
            <p className="mt-2 text-xs text-stone-500">The link shares the market only, never your position size, entry or liquidation price.</p>
          </div>
        )}
        <CoverDisclosure />
        <GuardDisclosure />
      </aside>
    </div>
  );
}
