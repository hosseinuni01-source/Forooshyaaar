import assert from "node:assert/strict";
import { test } from "node:test";

import {
  canAddProducts,
  canCreateMonthlyOrders,
  getPlanLimits,
  getRemainingMonthlyOrderQuota,
  getRemainingProductQuota,
  isUnlimitedPlan,
  type ShopPlanLike,
} from "./plans";

const proShop: ShopPlanLike = {
  planTier: "PRO",
  maxProducts: 5,
  maxMonthlyOrders: 20,
};

const freeShop: ShopPlanLike = {
  planTier: "FREE",
  maxProducts: 5,
  maxMonthlyOrders: 20,
};

test("isUnlimitedPlan is true only for PRO", () => {
  assert.equal(isUnlimitedPlan(proShop), true);
  assert.equal(isUnlimitedPlan(freeShop), false);
});

test("getPlanLimits returns null (unlimited) for PRO", () => {
  assert.deepEqual(getPlanLimits(proShop), {
    maxProducts: null,
    maxMonthlyOrders: null,
  });
});

test("getPlanLimits returns stored limits for FREE", () => {
  assert.deepEqual(getPlanLimits(freeShop), {
    maxProducts: 5,
    maxMonthlyOrders: 20,
  });
});

test("canAddProducts enforces the product quota on FREE", () => {
  assert.equal(canAddProducts(freeShop, 4), true); // 4 + 1 = 5 <= 5
  assert.equal(canAddProducts(freeShop, 5), false); // 5 + 1 = 6 > 5
  assert.equal(canAddProducts(freeShop, 3, 2), true); // 3 + 2 = 5 <= 5
  assert.equal(canAddProducts(freeShop, 3, 3), false); // 3 + 3 = 6 > 5
});

test("canAddProducts is unlimited on PRO", () => {
  assert.equal(canAddProducts(proShop, 1000, 500), true);
});

test("canCreateMonthlyOrders enforces the monthly quota on FREE", () => {
  assert.equal(canCreateMonthlyOrders(freeShop, 19), true);
  assert.equal(canCreateMonthlyOrders(freeShop, 20), false);
  assert.equal(canCreateMonthlyOrders(freeShop, 10, 11), false);
  assert.equal(canCreateMonthlyOrders(freeShop, 10, 10), true);
});

test("canCreateMonthlyOrders is unlimited on PRO", () => {
  assert.equal(canCreateMonthlyOrders(proShop, 5000, 5000), true);
});

test("getRemainingProductQuota clamps to zero and is null on PRO", () => {
  assert.equal(getRemainingProductQuota(freeShop, 3), 2);
  assert.equal(getRemainingProductQuota(freeShop, 5), 0);
  assert.equal(getRemainingProductQuota(freeShop, 7), 0);
  assert.equal(getRemainingProductQuota(proShop, 3), null);
});

test("getRemainingMonthlyOrderQuota clamps to zero and is null on PRO", () => {
  assert.equal(getRemainingMonthlyOrderQuota(freeShop, 19), 1);
  assert.equal(getRemainingMonthlyOrderQuota(freeShop, 25), 0);
  assert.equal(getRemainingMonthlyOrderQuota(proShop, 25), null);
});
