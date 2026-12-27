import assert from "node:assert/strict";
import { test } from "node:test";

import { calculateOrderTotals, calculateProfitSummary } from "./finance";

test("calculateOrderTotals sums items, shipping and discount", () => {
  const totals = calculateOrderTotals(
    [
      { quantity: 2, unitSalePrice: 150000n },
      { quantity: 1, unitSalePrice: 50000n },
    ],
    40000n,
    10000n,
  );

  assert.equal(totals.subtotal, 350000n);
  assert.equal(totals.totalAmount, 380000n);
});

test("calculateOrderTotals rejects invalid quantities, prices and fees", () => {
  assert.throws(
    () => calculateOrderTotals([{ quantity: 0, unitSalePrice: 100n }], 0n, 0n),
    RangeError,
  );
  assert.throws(
    () => calculateOrderTotals([{ quantity: 1, unitSalePrice: -1n }], 0n, 0n),
    RangeError,
  );
  assert.throws(
    () => calculateOrderTotals([{ quantity: 1, unitSalePrice: 100n }], -5n, 0n),
    RangeError,
  );
  assert.throws(
    () => calculateOrderTotals([{ quantity: 1, unitSalePrice: 100n }], 0n, -5n),
    RangeError,
  );
});

test("calculateOrderTotals rejects discounts larger than the invoice", () => {
  assert.throws(
    () => calculateOrderTotals([{ quantity: 1, unitSalePrice: 100n }], 0n, 200n),
    RangeError,
  );
});

test("calculateProfitSummary excludes cancelled orders and tracks unpaid", () => {
  const summary = calculateProfitSummary(
    [
      {
        fulfillmentStatus: "DELIVERED",
        paidAmount: 150n,
        shippingFee: 20n,
        discountAmount: 10n,
        totalAmount: 210n,
        items: [
          { quantity: 2, unitSalePriceSnapshot: 100n, unitCostPriceSnapshot: 60n },
        ],
      },
      {
        fulfillmentStatus: "CANCELLED",
        paidAmount: 0n,
        shippingFee: 0n,
        discountAmount: 0n,
        totalAmount: 999n,
        items: [
          { quantity: 5, unitSalePriceSnapshot: 100n, unitCostPriceSnapshot: 10n },
        ],
      },
    ],
    [{ amount: 30n }, { amount: 20n }],
  );

  assert.equal(summary.grossSales, 190n); // 200 - 10 discount
  assert.equal(summary.shippingCollected, 20n);
  assert.equal(summary.cogs, 120n); // 2 * 60
  assert.equal(summary.grossProfit, 70n); // 190 - 120
  assert.equal(summary.totalExpenses, 50n);
  assert.equal(summary.netProfit, 20n); // 70 - 50
  assert.equal(summary.paidTotal, 150n);
  assert.equal(summary.unpaidTotal, 60n); // 210 - 150
});

test("calculateProfitSummary with no data returns zeros", () => {
  const summary = calculateProfitSummary([], []);

  assert.equal(summary.grossSales, 0n);
  assert.equal(summary.netProfit, 0n);
  assert.equal(summary.unpaidTotal, 0n);
});
