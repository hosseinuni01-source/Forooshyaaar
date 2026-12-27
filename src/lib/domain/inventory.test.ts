import assert from "node:assert/strict";
import { test } from "node:test";

import { calculateWeightedAverageCost } from "./inventory";

test("first received stock defines the cost basis", () => {
  assert.equal(calculateWeightedAverageCost(0, 0n, 10, 150000n), 150000n);
});

test("weighted average cost uses integer BigInt math", () => {
  // (8 * 90 + 2 * 190) / 10 = 110 exactly
  assert.equal(calculateWeightedAverageCost(8, 90n, 2, 190n), 110n);
});

test("weighted average cost rounds to the nearest whole Toman", () => {
  // (3 * 100 + 1 * 101) = 401; (401 + 4/2) / 4 = 100.75 -> 100
  assert.equal(calculateWeightedAverageCost(3, 100n, 1, 101n), 100n);
});

test("weighted average handles mixed old/new costs at scale", () => {
  // 120 * 1000 + 30 * 2000 = 180000; (180000 + 75) / 150 = 1200.5 -> 1200
  assert.equal(calculateWeightedAverageCost(120, 1000n, 30, 2000n), 1200n);
});

test("calculateWeightedAverageCost rejects invalid inputs", () => {
  assert.throws(() => calculateWeightedAverageCost(10, 100n, 0, 150n), RangeError);
  assert.throws(() => calculateWeightedAverageCost(10, 100n, 2.5, 150n), RangeError);
  assert.throws(() => calculateWeightedAverageCost(10, 100n, 5, -1n), RangeError);
  assert.throws(() => calculateWeightedAverageCost(10, -5n, 5, 100n), RangeError);
});
