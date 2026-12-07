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
  let openValid = false; try { new PublicKey(open); openValid = open.length > 30; } catch { /* invalid */ }

  return (
    <div className="grid gap-6 md:grid-cols-5">
      <section className="space-y-5 md:col-span-3">
        <div>
          <div className="flex items-center gap-2"><h1 className="text-2xl font-semibold">Pools</h1><Badge kind="LIVE (devnet)" /></div>
          <p className="mt-1 text-stone-600">
            Protect together. A family, co-op or community funds one vault; members vote with their share to buy cover;
            payouts return to the vault and everyone withdraws their share. The vault is a program address — no one, not even
            the creator, can move member funds outside these rules.
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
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
