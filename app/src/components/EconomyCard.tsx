"use client";
import Link from "next/link";
import { asCover, econQuestion, fmtScaled, type EconMarket } from "@/lib/economy";
import { cents, countdown, useNow, useSidePrices } from "./useCanopy";

/** Native economy market card (canopy_economy). */
export function EconomyCard({ e, prices = false }: { e: EconMarket; prices?: boolean }) {
  const now = useNow();
  const open = e.status === "OPEN" && e.closeTs > now;
  const sp = useSidePrices(prices && open ? asCover(e) : null);
  return (
    <Link href={`/economy/${e.pmMarket.toBase58()}`}
      className="block rounded-xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-canopy-600/40 hover:shadow">
      <p className="flex flex-wrap items-center gap-1.5 text-xs uppercase tracking-wide text-stone-500">
        <span className="rounded-full bg-canopy-100 px-1.5 py-0.5 font-medium normal-case text-canopy-700 ring-1 ring-inset ring-canopy-600/30">NATIVE</span>
        Economy · {e.country} · official data
      </p>
      <p className="mt-1 font-medium">{econQuestion(e)}</p>
      {prices && open && (
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm font-semibold tabular-nums">
          <span className="rounded-lg bg-canopy-50 px-3 py-1.5 text-canopy-700">YES {sp ? cents(sp.yes) : "…"}</span>
          <span className="rounded-lg bg-stone-100 px-3 py-1.5 text-stone-700">NO {sp ? cents(sp.no) : "…"}</span>
        </div>
      )}
      <p className="mt-2 text-sm text-stone-600">
        {open ? `Trading closes in ${countdown(e.closeTs - now)}` :
          e.status === "RESOLVED" ? `Settled from the official figure ${fmtScaled(e.attestedValue, e.decimals)}: ${e.yesWon ? "YES" : "NO"} won` :
          e.status === "UNRESOLVED" ? "No official figure attested by the deadline — unresolved" : "Trading closed — awaiting the official figure"}
      </p>
      {open && <p className="mt-1 text-xs text-stone-400">Devnet · seeded demo liquidity · test-USDC</p>}
    </Link>
  );
}
