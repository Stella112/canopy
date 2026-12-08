"use client";
import { Badge } from "./Badge";
import { comparatorWord, fmtPrice, type CoverMarket } from "@/lib/canopy";
import { countdown, useNow, useSidePriceState } from "./useCanopy";
import { MarketTile } from "./MarketTile";

const SHORT: Record<string, string> = { XAU: "gold", EURUSD: "EUR/USD" };
const THUMB: Record<string, string> = { XAU: "Au", EURUSD: "€/$", SOL: "SOL", BTC: "BTC" };
export const shortName = (m: CoverMarket) => (m.feed ? SHORT[m.feed.key] ?? m.feed.key : "the price");

export function statusKind(m: CoverMarket, now: number) {
  return m.status === "OPEN" && m.expiry <= now ? "EXPIRED" : m.status;
}
void Badge;

/** `prices` adds live YES/NO prices (two $1 buy simulations per card), for short lists only. */
export function MarketCard({ m, prices = false }: { m: CoverMarket; prices?: boolean }) {
  const now = useNow();
  const kind = statusKind(m, now);
  const { prices: sp, failed } = useSidePriceState(prices ? m : null);
  const state = kind !== "OPEN" ? "closed" : !prices ? "loading" : sp ? "open" : failed ? "unavailable" : "loading";
  const outcome = kind === "EXPIRED" ? "Expired · settling from Pyth" :
    m.status === "RESOLVED" ? `${m.yesWon ? "Yes" : "No"} won · ${fmtPrice(m.resolvedPrice, m.expo)}` :
    m.status === "ADMIN_RESOLVED" ? `${m.yesWon ? "Yes" : "No"} · admin-resolved` : "Unresolved · escalated";
  return (
    <MarketTile href={`/market/${m.address.toBase58()}`} thumb={THUMB[m.feed?.key ?? ""] ?? (m.feed?.key ?? "?").slice(0, 3)}
      kicker={`${m.feed?.category ?? "Market"} · Canopy`}
      question={<>Will {shortName(m)} be {comparatorWord(m.comparator)} {fmtPrice(m.strike, m.expo)} at expiry?</>}
      state={state} prices={sp} outcome={outcome}
      footer={kind === "OPEN" ? `Ends in ${countdown(m.expiry - now)}` : new Date(m.expiry * 1000).toLocaleDateString()} source="Pyth · devnet" />
  );
}
