// Plain arithmetic for Lock / Protected Perps. No prices or fees are invented here: inputs come from Pyth, Phoenix or the user.

/** Signed distance from price to liquidation, in the direction that hurts (matches keeper/guardRules.mjs). */
export function distancePct(side: "L" | "S", price: number, liq: number) {
  return ((side === "L" ? price - liq : liq - price) / price) * 100;
}
export function distanceText(side: "L" | "S", price: number, liq: number) {
  const d = distancePct(side, price, liq);
  return d <= 0 ? "price is at or past your liquidation level" : `${d.toFixed(2)}% ${side === "L" ? "above" : "below"} your liquidation price`;
}

export interface HedgeInput { exposureUsd: number; hurtsWhen: "rises" | "falls"; hedgeRatioPct: number; markPrice: number; leverage: number; takerFee: number }
export interface HedgePlan { side: "LONG" | "SHORT"; notionalUsd: number; sizeUnits: number; marginUsd: number; openFeeUsd: number }

/** A hedge takes the opposite of the exposure: if a price rise hurts you, a long perp gains when it rises. */
export function hedgePlan(i: HedgeInput): HedgePlan | null {
  if (!(i.exposureUsd > 0) || !(i.markPrice > 0) || !(i.leverage >= 1) || !(i.hedgeRatioPct > 0)) return null;
  const notionalUsd = (i.exposureUsd * i.hedgeRatioPct) / 100;
  return {
    side: i.hurtsWhen === "rises" ? "LONG" : "SHORT",
    notionalUsd, sizeUnits: notionalUsd / i.markPrice, marginUsd: notionalUsd / i.leverage, openFeeUsd: notionalUsd * i.takerFee,
  };
}
