"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { cents } from "./useCanopy";

/** Compact consumer market card: thumbnail, question, chance, YES/NO prices, closing line, source label. */
export function MarketTile({ href, thumb, kicker, question, state, prices, footer, source, outcome }: {
  href: string; thumb: ReactNode; kicker: string; question: ReactNode;
  state: "open" | "loading" | "unavailable" | "closed";
  prices?: { yes: number; no: number } | null; footer: string; source: string; outcome?: string;
}) {
  return (
    <Link href={href} className="group flex flex-col rounded-2xl border border-stone-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-canopy-600/50 hover:shadow-[0_8px_24px_-12px_rgba(23,76,54,.25)]">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-canopy-50 text-sm font-semibold text-canopy-700">{thumb}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase tracking-wide text-stone-500">{kicker}</p>
          <p className="mt-0.5 line-clamp-2 font-medium leading-snug text-stone-900">{question}</p>
        </div>
        {state === "open" && prices && (
          <div className="text-right"><p className="text-xl font-semibold tabular-nums text-stone-900">{Math.round(prices.yes * 100)}%</p><p className="text-[10px] text-stone-500">chance</p></div>
        )}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 text-sm font-medium">
        {state === "closed" ? (
          <span className="col-span-2 rounded-lg bg-stone-100 px-3 py-2 text-center text-stone-700">{outcome ?? "Closed"}</span>
        ) : state === "open" && prices ? (
          <>
            <span className="rounded-lg bg-canopy-50 px-3 py-2 text-center text-canopy-700 group-hover:bg-canopy-100">Yes {cents(prices.yes)}</span>
            <span className="rounded-lg bg-red-50 px-3 py-2 text-center text-red-700">No {cents(prices.no)}</span>
          </>
        ) : (
          <span className="col-span-2 rounded-lg bg-stone-50 px-3 py-2 text-center text-xs text-stone-500">
            {state === "unavailable" ? "Price unavailable right now · open to retry" : "Getting the live price…"}
          </span>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-stone-500">
        <span>{footer}</span><span className="truncate">{source}</span>
      </div>
    </Link>
  );
}
