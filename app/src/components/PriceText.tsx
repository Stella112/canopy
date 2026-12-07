"use client";
import type { PythPrice } from "@/lib/canopy";
import { fmtPrice } from "@/lib/canopy";

/** Price with loading / unavailable states — never a silent "…" forever. */
export function PriceText({ price, error }: { price: PythPrice | null; error: string | null }) {
  if (price) return <span className="font-medium tabular-nums">{fmtPrice(price.price, price.expo)}{error && <span className="ml-1 text-xs text-amber-700">(last known — refresh failing)</span>}</span>;
  if (error) return <span className="text-red-700" title={error}>unavailable right now — retrying</span>;
  return <span className="text-stone-400">loading…</span>;
}
