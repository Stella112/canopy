/** Fuel-cost exposure from the user's own numbers. No prices, rates or coefficients are built in. */
export interface FuelInput { units: number; pricePerUnit: number; increasePct: number }
export interface FuelResult { monthlyCost: number; extraPerMonth: number; extraPerYear: number }

export function fuelExposure(i: FuelInput): FuelResult | null {
  if (!(i.units > 0) || !(i.pricePerUnit > 0) || !Number.isFinite(i.increasePct)) return null;
  const monthlyCost = i.units * i.pricePerUnit;
  const extraPerMonth = (monthlyCost * i.increasePct) / 100;
  return { monthlyCost, extraPerMonth, extraPerYear: extraPerMonth * 12 };
}
