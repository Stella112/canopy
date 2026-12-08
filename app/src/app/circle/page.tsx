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
import { useCoverMarkets } from "@/components/useCanopy";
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

/** Circles: a shareable link = pool id (p) + market watchlist (m, comma-separated). No backend, no accounts. */
function CircleView() {
  const params = useSearchParams();
  const { connection } = useConnection();
  const { markets } = useCoverMarkets();
  const [pool, setPool] = useState<Pool | null>(null);
  const poolKey = useMemo(() => { try { return params.get("p") ? new PublicKey(params.get("p")!) : null; } catch { return null; } }, [params]);
  const watch = useMemo(() => (params.get("m") ?? "").split(",").filter(Boolean), [params]);
  const [picked, setPicked] = useState<string[]>([]);
  useEffect(() => { if (poolKey) fetchPool(connection, poolKey).then(setPool).catch(() => setPool(null)); }, [connection, poolKey]);
  const watched = (markets ?? []).filter((x) => watch.includes(x.address.toBase58()));
  const builderPath = picked.length ? `/circle?m=${picked.join(",")}` : "";
  const { publicKey } = useWallet();
  const invited = !!poolKey || watch.length > 0;
  const selfPath = `/circle?${params.toString()}`;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2"><h1 className="text-2xl font-semibold">Circle</h1><Badge kind="LIVE (devnet)" /></div>
        <p className="mt-1 text-stone-600">A shared view of the markets and pool your group watches. Everything is in the link — no sign-up, no server.</p>
      </div>
      {invited && (
        <div className="rounded-xl bg-canopy-50 p-4 ring-1 ring-canopy-600/20">
          <p className="font-semibold">You were invited to a Circle.</p>
          <p className="mt-1 text-sm text-stone-700">Your friends shared {watch.length > 0 ? `${watch.length} market${watch.length > 1 ? "s" : ""}` : "a pool"}. Open a market to take your own YES position (cover) from your own wallet{poolKey ? ", or join the pool to buy cover together" : ""}. Your wallet, your position, your payout.</p>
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
      {invited && <div className="rounded-xl border border-stone-200 bg-white p-4"><ShareBar path={selfPath} text="Our Canopy Circle: markets we're watching together, on Solana devnet." title="Pass this Circle on" /></div>}
      {!poolKey && watch.length === 0 && (
        <section className="rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="font-semibold">Make a Circle link</h2>
          <p className="mt-1 text-sm text-stone-600">Pick markets to share. To share a pool too, use the link on the pool&apos;s page.</p>
          <div className="mt-3 space-y-2">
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
          {builderPath && <div className="mt-4"><ShareBar path={builderPath} text="Watch these markets with me on Canopy (Solana devnet)." title="Share your Circle" /></div>}
        </section>
      )}
    </div>
  );
}

export default function CirclePage() {
  return <Suspense fallback={<p className="text-stone-500">Loading…</p>}><CircleView /></Suspense>;
}
