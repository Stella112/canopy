import Link from "next/link";
import { fmtUsdc } from "@/lib/canopy";
import type { Pool } from "@/lib/pool";

const STATE: Record<Pool["state"], string> = { IDLE: "Open to join", PROPOSED: "Vote in progress", HOLDING: "Holding cover" };

export function PoolCard({ p }: { p: Pool }) {
  return (
    <Link href={`/pool/${p.address.toBase58()}`} className="block rounded-xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-canopy-600/40 hover:shadow">
      <div className="flex items-start justify-between gap-2">
        <p className="font-medium">{p.name}</p>
        <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600">{STATE[p.state]}</span>
      </div>
      <p className="mt-2 text-sm text-stone-600 tabular-nums">{p.memberCount} member{p.memberCount === 1 ? "" : "s"} · {fmtUsdc(p.usdc)} test-USDC in vault</p>
      <p className="text-xs text-stone-500">Buys cover when more than {p.thresholdBps / 100}% of shares approve</p>
    </Link>
  );
}
