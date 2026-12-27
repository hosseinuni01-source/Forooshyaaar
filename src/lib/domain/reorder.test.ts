import assert from "node:assert/strict";
import { test } from "node:test";

import { calculateReorder } from "./reorder";

test("calculateReorder computes velocity, coverage and suggested quantity", () => {
  const result = calculateReorder({
    soldUnitsInPeriod: 30,
    periodDays: 30,
    currentStock: 4,
    minStock: 5,
    leadTimeDays: 7,
    safetyBufferDays: 3,
  });

  assert.equal(result.salesVelocityPerDay, 1);
  assert.equal(result.daysOfStockLeft, 4);
  assert.equal(result.coverageDays, 10);
  assert.equal(result.targetStock, 10);
  assert.equal(result.suggestedReorderQty, 6);
  assert.equal(result.isLowStock, true);
  assert.ok(result.explanation.includes("سفارش"));
  assert.ok(result.explanation.length > 0);
});

test("calculateReorder handles zero sales without estimating days left", () => {
  const result = calculateReorder({
    soldUnitsInPeriod: 0,
    periodDays: 30,
    currentStock: 10,
    minStock: 5,
    leadTimeDays: 7,
    safetyBufferDays: 3,
  });

  assert.equal(result.salesVelocityPerDay, 0);
  assert.equal(result.daysOfStockLeft, null);
  assert.equal(result.targetStock, 5);
  assert.equal(result.suggestedReorderQty, 0);
  assert.equal(result.isLowStock, false);
});

test("calculateReorder never suggests below min stock floor", () => {
  const result = calculateReorder({
    soldUnitsInPeriod: 10,
    periodDays: 30,
    currentStock: 10,
    minStock: 20,
    leadTimeDays: 7,
    safetyBufferDays: 3,
  });

  // velocity ~0.33/day, coverage 10 days -> ceil(3.3) = 4, but minStock = 20 wins
  assert.equal(result.targetStock, 20);
  assert.equal(result.suggestedReorderQty, 10);
  assert.equal(result.isLowStock, true);
});

test("calculateReorder suggests nothing when stock already covers target", () => {
  const result = calculateReorder({
    soldUnitsInPeriod: 30,
    periodDays: 30,
    currentStock: 25,
    minStock: 5,
    leadTimeDays: 7,
    safetyBufferDays: 3,
  });

  assert.equal(result.targetStock, 10);
  assert.equal(result.suggestedReorderQty, 0);
});

test("calculateReorder throws on invalid inputs", () => {
  assert.throws(
    () =>
      calculateReorder({
        soldUnitsInPeriod: 10,
        periodDays: 0,
        currentStock: 5,
        minStock: 5,
        leadTimeDays: 7,
        safetyBufferDays: 3,
      }),
    RangeError,
  );

  assert.throws(
    () =>
      calculateReorder({
        soldUnitsInPeriod: 10,
        periodDays: 30,
        currentStock: -1,
        minStock: 5,
        leadTimeDays: 7,
        safetyBufferDays: 3,
      }),
    RangeError,
  );
});
