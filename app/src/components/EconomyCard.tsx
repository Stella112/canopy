"use client";
import { asCover, econQuestion, fmtEcon, type EconMarket } from "@/lib/economy";
import { countdown, useNow, useSidePriceState } from "./useCanopy";
import { MarketTile } from "./MarketTile";

/** Native economy market card (canopy_economy). */
export function EconomyCard({ e, prices = false }: { e: EconMarket; prices?: boolean }) {
  const now = useNow();
  const open = e.status === "OPEN" && e.closeTs > now;
  const { prices: sp, failed } = useSidePriceState(prices && open ? asCover(e) : null);
  const state = !open ? "closed" : !prices ? "loading" : sp ? "open" : failed ? "unavailable" : "loading";
  const outcome = e.status === "RESOLVED" ? `${e.yesWon ? "Yes" : "No"} won · official ${fmtEcon(e, e.attestedValue)}` :
    e.status === "UNRESOLVED" ? "Unresolved" : "Closed · awaiting official figure";
  return (
    <MarketTile href={`/economy/${e.pmMarket.toBase58()}`} thumb={e.country} kicker={`Economy · ${e.country} · Canopy`}
      question={econQuestion(e)} state={state} prices={sp} outcome={outcome}
      footer={open ? `Closes in ${countdown(e.closeTs - now)}` : new Date(e.closeTs * 1000).toLocaleDateString()} source="Official data · devnet" />
  );
}
