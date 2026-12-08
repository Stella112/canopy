"use client";
import Link from "next/link";
import { Badge } from "./Badge";
import { comparatorWord, fmtPrice, type CoverMarket } from "@/lib/canopy";
import { cents, countdown, useNow, useSidePrices } from "./useCanopy";

const SHORT: Record<string, string> = { XAU: "gold", EURUSD: "EUR/USD" };
export const shortName = (m: CoverMarket) => (m.feed ? SHORT[m.feed.key] ?? m.feed.key : "the price");

export function statusKind(m: CoverMarket, now: number) {
  return m.status === "OPEN" && m.expiry <= now ? "EXPIRED" : m.status;
}

/** `prices` adds live YES/NO prices (two $1 buy simulations per card), for short lists only. */
export function MarketCard({ m, prices = false }: { m: CoverMarket; prices?: boolean }) {
  const now = useNow();
  const kind = statusKind(m, now);
  const sp = useSidePrices(prices ? m : null);
  return (
    <Link href={`/market/${m.address.toBase58()}`}
      className="block rounded-xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-canopy-600/40 hover:shadow">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="flex flex-wrap items-center gap-1.5 text-xs uppercase tracking-wide text-stone-500">
            <span className="rounded-full bg-canopy-100 px-1.5 py-0.5 font-medium normal-case text-canopy-700 ring-1 ring-inset ring-canopy-600/30">NATIVE</span>
            {m.feed?.category ?? "—"} · {m.feed?.label ?? m.feedId.slice(0, 10)}
          </p>
          <p className="mt-1 font-medium">
            Will {shortName(m)} be <span className="font-semibold">{comparatorWord(m.comparator)} {fmtPrice(m.strike, m.expo)}</span> at expiry?
          </p>
        </div>
        <Badge kind={kind} />
      </div>
      {prices && kind === "OPEN" && (
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm font-semibold tabular-nums">
          <span className="rounded-lg bg-canopy-50 px-3 py-1.5 text-canopy-700">YES {sp ? cents(sp.yes) : "…"}</span>
          <span className="rounded-lg bg-stone-100 px-3 py-1.5 text-stone-700">NO {sp ? cents(sp.no) : "…"}</span>
        </div>
      )}
      <p className="mt-2 text-sm text-stone-600">
        {kind === "OPEN" ? `Expires in ${countdown(m.expiry - now)}` :
          kind === "EXPIRED" ? "Expired — awaiting Pyth settlement" :
          m.status === "RESOLVED" ? `Settled from Pyth: ${m.yesWon ? "YES" : "NO"} won at ${fmtPrice(m.resolvedPrice, m.expo)}` :
          m.status === "ADMIN_RESOLVED" ? `Escalated, admin-resolved: ${m.yesWon ? "YES" : "NO"}` : "No valid Pyth price in window — escalated"}
      </p>
      {kind === "OPEN" && <p className="mt-1 text-xs text-stone-400">Devnet · seeded demo liquidity · test-USDC</p>}
    </Link>
  );
}
