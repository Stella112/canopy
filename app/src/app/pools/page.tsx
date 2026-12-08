"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useWallet } from "@solana/wallet-adapter-react";
import { PublicKey } from "@solana/web3.js";
import { Badge } from "@/components/Badge";
import { CoverDisclosure } from "@/components/Disclosures";
import { TxStatus } from "@/components/TxStatus";
import { useSendTx } from "@/components/useSendTx";
import { createPoolTx } from "@/lib/pool";
import { PoolCard } from "@/components/PoolCard";
import { usePools } from "@/components/usePools";
import Link from "next/link";
import { RequestMarket } from "@/components/RequestMarket";

export default function PoolsPage() {
  const router = useRouter();
  const { publicKey } = useWallet();
  const tx = useSendTx();
  const [name, setName] = useState("");
  const [threshold, setThreshold] = useState(50);
  const [open, setOpen] = useState("");

  async function create() {
    if (!publicKey) return;
    const { tx: t, pool } = createPoolTx(publicKey, name.trim() || "My protection pool", threshold * 100);
    if (await tx.send(t, "Create pool")) router.push(`/pool/${pool.toBase58()}`);
  }
  const { pools, members, error: poolsErr } = usePools();
  const mine = new Set((members ?? []).filter((x) => publicKey && x.wallet.equals(publicKey) && x.shares > 0n).map((x) => x.pool.toBase58()));
  const listed = (pools ?? []).slice().sort((a, b) => Number(b.usdc - a.usdc));
  let openValid = false; try { new PublicKey(open); openValid = open.length > 30; } catch { /* invalid */ }

  return (
    <div className="grid gap-6 md:grid-cols-5">
      <section className="space-y-5 md:col-span-3">
        <div>
          <div className="flex items-center gap-2"><h1 className="text-2xl font-semibold">Together</h1><Badge kind="LIVE (devnet)" /></div>
          <p className="mt-1 text-stone-600">Predict and protect with friends, families and communities — whether you follow AI, music, gold or fuel prices.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { t: "Predict Together", b: "Share any market by WhatsApp, Telegram, X or link. Friends open the exact market and take their own YES or NO.", href: "/explore", cta: "Pick a market" },
            { t: "Circles", b: "Interest groups with a shared watchlist: Canopy markets, economy markets and events elsewhere. One link, no sign-up.", href: "/circle", cta: "Start a Circle" },
            { t: "Protect Together", b: "Share a protection plan as a link to its market. Friends size their own cover; your position stays private.", href: "/perps/protected", cta: "Make a plan" },
            { t: "Share cards", b: "A card of your position or its result, read from the chain, ready to post.", href: "/portfolio", cta: "From your portfolio" },
          ].map((x) => (
            <Link key={x.t} href={x.href} className="group rounded-xl border border-stone-200 bg-white p-4 text-sm transition hover:border-canopy-600/40">
              <p className="font-semibold">{x.t}</p><p className="mt-1 text-stone-600">{x.b}</p>
              <p className="mt-2 font-medium text-canopy-700 group-hover:underline">{x.cta} →</p>
            </Link>
          ))}
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4"><RequestMarket /></div>
        <div>
          <h2 className="text-lg font-semibold">Pools · protect together</h2>
          <p className="mt-1 text-sm text-stone-600">
            A family, co-op or community funds one vault; members vote with their share to buy cover;
            payouts return to the vault and everyone withdraws their share. The vault is a program address — no one, not even
            the creator, can move member funds outside these rules.
          </p>
        </div>
        <div>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">Pools on devnet</h2>
          {poolsErr && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Could not load pools: {poolsErr}</p>}
          {!pools && !poolsErr && <div className="grid gap-3 sm:grid-cols-2">{[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-stone-200/60" />)}</div>}
          {pools && listed.length === 0 && <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500">No pools yet. Create the first one below.</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            {listed.map((p) => (
              <div key={p.address.toBase58()} className="relative">
                <PoolCard p={p} />
                {mine.has(p.address.toBase58()) && <span className="absolute right-3 bottom-3 rounded-full bg-canopy-600 px-2 py-0.5 text-[10px] font-semibold text-white">You&apos;re a member</span>}
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-stone-500">Pools are public on-chain accounts: name, member count and vault balance. Who holds which share is not shown here.</p>
        </div>
        <div id="create" className="scroll-mt-24 rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="font-semibold">Create a pool</h2>
          <label className="mt-3 block text-sm">Name
            <input value={name} maxLength={32} onChange={(e) => setName(e.target.value)} placeholder="e.g. Lagos Transport Co-op"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2" />
          </label>
          <label className="mt-3 block text-sm">Approval needed: more than <span className="font-semibold">{threshold}%</span> of shares
            <input type="range" min={1} max={99} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} className="mt-2 w-full accent-canopy-600" />
          </label>
          <button onClick={create} disabled={!publicKey || tx.busy}
            className="mt-3 w-full rounded-lg bg-canopy-600 px-4 py-2.5 font-medium text-white hover:bg-canopy-700 disabled:opacity-50">
            {publicKey ? "Create pool" : "Connect a wallet to create a pool"}
          </button>
          <div className="mt-2"><TxStatus {...tx} /></div>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="font-semibold">Open a pool</h2>
          <p className="mt-1 text-sm text-stone-600">Got a Circle link? Just open it. Or paste a pool address:</p>
          <div className="mt-2 flex gap-2">
            <input aria-label="Pool address" value={open} onChange={(e) => setOpen(e.target.value.trim())} className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm" />
            <button disabled={!openValid} onClick={() => router.push(`/pool/${open}`)} className="rounded-lg bg-stone-800 px-4 text-white disabled:opacity-40">Open</button>
          </div>
        </div>
      </section>
      <aside className="md:col-span-2"><CoverDisclosure /></aside>
    </div>
  );
}
