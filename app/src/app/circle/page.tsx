"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { Buffer } from "buffer";
import { Badge } from "@/components/Badge";
import { MarketCard } from "@/components/MarketCard";
import { ShareBar } from "@/components/ShareBar";
import { DemoWalletButton } from "@/components/DemoWalletButton";
import { useCoverMarkets, useEconMarkets } from "@/components/useCanopy";
import { ExternalMarkets } from "@/components/ExternalMarkets";
import { EconomyCard } from "@/components/EconomyCard";
import { COVER, fmtUsdc } from "@/lib/canopy";
import { BOT_NAME, marketWatchPayload, telegramLink } from "@/lib/guard";
import { fetchPool, type Pool } from "@/lib/pool";

/** Telegram deep link: the Guard keeper alerts this chat before the market expires and when it settles. */
function AlertLink({ coverMarket, label }: { coverMarket: string; label: string }) {
  const link = telegramLink(marketWatchPayload(coverMarket));
  if (!link) return null;
  return (
    <a href={link} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex rounded-lg bg-sky-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-700">
      {label} (@{BOT_NAME})
    </a>
  );
}

const INTERESTS: { name: string; cat: string }[] = [
  { name: "AI Builders", cat: "AI" }, { name: "Afrobeats & Culture", cat: "Culture" }, { name: "Gold Traders", cat: "Trending" },
  { name: "Lagos Transport Operators", cat: "Economy" }, { name: "International Students", cat: "Economy" }, { name: "Crypto Friends", cat: "Crypto" },
];
const IDS = (v: string | null) => (v ?? "").split(",").filter(Boolean).slice(0, 12);

/** Circles: a shareable link = name (n) + pool (p) + Canopy markets (m) + economy markets (e) + external events (x). No backend, no accounts. */
function CircleView() {
  const params = useSearchParams();
  const { connection } = useConnection();
  const { markets } = useCoverMarkets();
  const [pool, setPool] = useState<Pool | null>(null);
  const poolKey = useMemo(() => { try { return params.get("p") ? new PublicKey(params.get("p")!) : null; } catch { return null; } }, [params]);
  const watch = useMemo(() => IDS(params.get("m")), [params]);
  const econWatch = useMemo(() => IDS(params.get("e")), [params]);
  const extWatch = useMemo(() => IDS(params.get("x")).slice(0, 6), [params]);
  const circleName = (params.get("n") ?? "").slice(0, 48);
  const [picked, setPicked] = useState<string[]>([]);
  const [pickedEcon, setPickedEcon] = useState<string[]>([]);
  const [pickedExt, setPickedExt] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [extCat, setExtCat] = useState("AI");
  const { markets: econ } = useEconMarkets();
  useEffect(() => { if (poolKey) fetchPool(connection, poolKey).then(setPool).catch(() => setPool(null)); }, [connection, poolKey]);
  const watched = (markets ?? []).filter((x) => watch.includes(x.address.toBase58()));
  const qs = new URLSearchParams();
  if (name.trim()) qs.set("n", name.trim().slice(0, 48));
  if (picked.length) qs.set("m", picked.join(","));
  if (pickedEcon.length) qs.set("e", pickedEcon.join(","));
  if (pickedExt.length) qs.set("x", pickedExt.slice(0, 6).join(","));
  const builderPath = picked.length || pickedEcon.length || pickedExt.length ? `/circle?${qs.toString()}` : "";
  const toggle = (list: string[], set: (v: string[]) => void) => (id: string) => set(list.includes(id) ? list.filter((y) => y !== id) : [...list, id]);
  const { publicKey } = useWallet();
  const total = watch.length + econWatch.length + extWatch.length;
  const invited = !!poolKey || total > 0;
  const selfPath = `/circle?${params.toString()}`;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2"><h1 className="text-2xl font-semibold">{circleName || "Circle"}</h1><Badge kind="LIVE (devnet)" /></div>
        <p className="mt-1 text-stone-600">A Circle is a group following the same markets: AI, culture, gold, fuel or anything else. Everything is in the link — no sign-up, no server. Each person keeps their own wallet and decisions.</p>
      </div>
      {invited && (
        <div className="rounded-xl bg-canopy-50 p-4 ring-1 ring-canopy-600/20">
          <p className="font-semibold">You were invited to a Circle.</p>
          <p className="mt-1 text-sm text-stone-700">Your friends shared {total > 0 ? `${total} market${total > 1 ? "s" : ""}` : "a pool"}. Open a market to take your own YES position (cover) from your own wallet{poolKey ? ", or join the pool to buy cover together" : ""}. Your wallet, your position, your payout.</p>
          {!publicKey && <div className="mt-3 flex flex-wrap items-center gap-3"><DemoWalletButton label="Try it with a demo wallet" /><span className="text-xs text-stone-500">Creates a devnet wallet in this browser and funds it with test-USDC. No install.</span></div>}
        </div>
      )}
      {poolKey && (
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-xs uppercase tracking-wide text-stone-500">Pool</p>
          {pool ? (
            <Link href={`/pool/${pool.address.toBase58()}`} className="mt-1 block">
              <p className="text-lg font-semibold">{pool.name}</p>
              <p className="text-sm text-stone-600">{pool.memberCount} members · {fmtUsdc(pool.usdc)} test-USDC · {pool.state.toLowerCase()} → open pool</p>
            </Link>
          ) : <p className="mt-1 text-sm text-stone-500">Loading pool…</p>}
          {pool && pool.state === "HOLDING" && (
            <AlertLink label="Alert me when the pool's cover settles"
              coverMarket={PublicKey.findProgramAddressSync([Buffer.from("cover"), pool.positionMarket.toBuffer()], COVER)[0].toBase58()} />
          )}
        </div>
      )}
      {watch.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Watchlist</h2>
          {!markets && <p className="text-stone-500">Loading…</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {watched.map((x) => (
              <div key={x.address.toBase58()}>
                <MarketCard m={x} />
                {x.status === "OPEN" && <AlertLink coverMarket={x.address.toBase58()} label="Get alerts for this market" />}
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-stone-500">Everyone who opens this link can turn on the same Telegram alerts: before expiry and when the market settles. Guard monitors and alerts; it never trades.</p>
        </section>
      )}
      {econWatch.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Economy markets</h2>
          <div className="grid gap-3 sm:grid-cols-2">{(econ ?? []).filter((x) => econWatch.includes(x.pmMarket.toBase58())).map((x) => <EconomyCard key={x.address.toBase58()} e={x} prices />)}</div>
        </section>
      )}
      {extWatch.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Elsewhere · real-money markets via Jupiter, read-only</h2>
          <ExternalMarkets ids={extWatch} />
        </section>
      )}
      {invited && <div className="rounded-xl border border-stone-200 bg-white p-4"><ShareBar path={selfPath} text={`${circleName || "Our Canopy Circle"}: markets we're following together on Canopy.`} title="Pass this Circle on" /></div>}
      {!poolKey && total === 0 && (
        <section className="rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="font-semibold">Start a Circle</h2>
          <p className="mt-1 text-sm text-stone-600">Name your group, pick what you follow together, and share the link. To share a pool too, use the link on the pool&apos;s page.</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {INTERESTS.map((i) => <button key={i.name} type="button" onClick={() => { setName(i.name); setExtCat(i.cat); }} className={`rounded-full px-2.5 py-1 text-xs ${name === i.name ? "bg-stone-900 text-white" : "bg-stone-100 hover:bg-stone-200"}`}>{i.name}</button>)}
          </div>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={48} placeholder="Circle name" className="mt-2 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm" />
          <h3 className="mt-4 text-sm font-semibold">Canopy markets</h3>
          <div className="mt-2 space-y-2">
            {(markets ?? []).filter((x) => x.status === "OPEN").map((x) => {
              const k = x.address.toBase58();
              return (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={picked.includes(k)} onChange={(e) => setPicked(e.target.checked ? [...picked, k] : picked.filter((y) => y !== k))} />
                  {x.label}
                </label>
              );
            })}
          </div>
          {(econ ?? []).some((x) => x.status === "OPEN") && <h3 className="mt-4 text-sm font-semibold">Economy markets</h3>}
          <div className="mt-2 space-y-2">
            {(econ ?? []).filter((x) => x.status === "OPEN").map((x) => {
              const k = x.pmMarket.toBase58();
              return <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={pickedEcon.includes(k)} onChange={() => toggle(pickedEcon, setPickedEcon)(k)} />{x.label}</label>;
            })}
          </div>
          <h3 className="mt-4 text-sm font-semibold">Events elsewhere (up to 6)</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["Trending", "AI", "Technology", "Economy", "Crypto", "Culture", "World"].map((c) => <button key={c} type="button" onClick={() => setExtCat(c)} className={`rounded-full px-2.5 py-1 text-xs ring-1 ${extCat === c ? "bg-stone-900 text-white ring-stone-900" : "ring-stone-300"}`}>{c}</button>)}
          </div>
          <div className="mt-2"><ExternalMarkets category={extCat} pick={{ selected: pickedExt, toggle: toggle(pickedExt, setPickedExt) }} /></div>
          {builderPath && <div className="mt-4"><ShareBar path={builderPath} text={`${name.trim() || "Our Circle"}: markets we're following together on Canopy.`} title="Share your Circle" /></div>}
        </section>
      )}
    </div>
  );
}

export default function CirclePage() {
  return <Suspense fallback={<p className="text-stone-500">Loading…</p>}><CircleView /></Suspense>;
}
