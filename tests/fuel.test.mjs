// Canopy Local fuel calculator. Run: node --test tests/*.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { fuelExposure } from "../app/src/lib/fuel.ts";

test("extra cost = units × price × increase%", () => {
  const r = fuelExposure({ units: 1000, pricePerUnit: 2, increasePct: 10 });
  assert.deepEqual(r, { monthlyCost: 2000, extraPerMonth: 200, extraPerYear: 2400 });
});
test("rejects empty or zero inputs", () => {
  assert.equal(fuelExposure({ units: 0, pricePerUnit: 2, increasePct: 10 }), null);
  assert.equal(fuelExposure({ units: 10, pricePerUnit: NaN, increasePct: 10 }), null);
});
test("a price fall gives a negative extra cost", () => {
  assert.equal(fuelExposure({ units: 100, pricePerUnit: 1, increasePct: -5 }).extraPerMonth, -5);
});
