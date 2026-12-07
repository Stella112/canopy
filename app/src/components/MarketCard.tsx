"use client";
import Link from "next/link";
import { Badge } from "./Badge";
import { comparatorWord, fmtPrice, type CoverMarket } from "@/lib/canopy";
import { countdown, useNow } from "./useCanopy";

export function statusKind(m: CoverMarket, now: number) {
  return m.status === "OPEN" && m.expiry <= now ? "EXPIRED" : m.status;
}

export function MarketCard({ m }: { m: CoverMarket }) {
  const now = useNow();
  const kind = statusKind(m, now);
  return (
    <Link href={`/market/${m.address.toBase58()}`}
      className="block rounded-xl border border-stone-200 bg-white p-4 shadow-sm transition hover:border-canopy-600/40 hover:shadow">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-wide text-stone-500">{m.feed?.category ?? "—"} · {m.feed?.label ?? m.feedId.slice(0, 10)}</p>
          <p className="mt-1 font-medium">
            Pays if price is <span className="font-semibold">{comparatorWord(m.comparator)} {fmtPrice(m.strike, m.expo)}</span>
          </p>
        </div>
        <Badge kind={kind} />
      </div>
      <p className="mt-2 text-sm text-stone-600">
        {kind === "OPEN" ? `Expires in ${countdown(m.expiry - now)}` :
          kind === "EXPIRED" ? "Expired — awaiting Pyth settlement" :
          m.status === "RESOLVED" ? `Settled from Pyth: ${m.yesWon ? "YES" : "NO"} won at ${fmtPrice(m.resolvedPrice, m.expo)}` :
          m.status === "ADMIN_RESOLVED" ? `Escalated, admin-resolved: ${m.yesWon ? "YES" : "NO"}` : "No valid Pyth price in window — escalated"}
      </p>
    </Link>
  );
}
