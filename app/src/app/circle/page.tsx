"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useConnection } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { Badge } from "@/components/Badge";
import { MarketCard } from "@/components/MarketCard";
import { useCoverMarkets } from "@/components/useCanopy";
import { fmtUsdc } from "@/lib/canopy";
import { fetchPool, type Pool } from "@/lib/pool";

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
  const builderUrl = typeof window !== "undefined" && picked.length ? `${window.location.origin}/circle?m=${picked.join(",")}` : "";

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2"><h1 className="text-2xl font-semibold">Circle</h1><Badge kind="LIVE (devnet)" /></div>
        <p className="mt-1 text-stone-600">A shared view of the markets and pool your group watches. Everything is in the link — no sign-up, no server.</p>
      </div>
      {poolKey && (
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <p className="text-xs uppercase tracking-wide text-stone-500">Pool</p>
          {pool ? (
            <Link href={`/pool/${pool.address.toBase58()}`} className="mt-1 block">
              <p className="text-lg font-semibold">{pool.name}</p>
              <p className="text-sm text-stone-600">{pool.memberCount} members · {fmtUsdc(pool.usdc)} test-USDC · {pool.state.toLowerCase()} → open pool</p>
            </Link>
          ) : <p className="mt-1 text-sm text-stone-500">Loading pool…</p>}
        </div>
      )}
      {watch.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Watchlist</h2>
          {!markets && <p className="text-stone-500">Loading…</p>}
          <div className="grid gap-3 sm:grid-cols-2">{watched.map((x) => <MarketCard key={x.address.toBase58()} m={x} />)}</div>
        </section>
      )}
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
          {builderUrl && <div className="mt-3 flex gap-2"><input readOnly value={builderUrl} className="w-full rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 font-mono text-xs" />
            <button onClick={() => navigator.clipboard.writeText(builderUrl)} className="rounded-lg bg-stone-800 px-3 text-white">Copy</button></div>}
        </section>
      )}
    </div>
  );
}

export default function CirclePage() {
  return <Suspense fallback={<p className="text-stone-500">Loading…</p>}><CircleView /></Suspense>;
}
