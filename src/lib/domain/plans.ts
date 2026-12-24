import type { PlanTier } from "@/generated/prisma/client";

export type ShopPlanLike = {
  planTier: PlanTier;
  maxProducts: number;
  maxMonthlyOrders: number;
};

export type PlanLimits = {
  maxProducts: number | null;
  maxMonthlyOrders: number | null;
};

/** PRO is treated as unlimited; FREE uses the limits stored on the shop. */
export function isUnlimitedPlan(shop: Pick<ShopPlanLike, "planTier">): boolean {
  return shop.planTier === "PRO";
}

export function getPlanLimits(shop: ShopPlanLike): PlanLimits {
  if (isUnlimitedPlan(shop)) {
    return { maxProducts: null, maxMonthlyOrders: null };
  }

  return {
    maxProducts: shop.maxProducts,
    maxMonthlyOrders: shop.maxMonthlyOrders,
  };
}

export function canAddProducts(
  shop: ShopPlanLike,
  currentProductCount: number,
  additional = 1,
): boolean {
  const { maxProducts } = getPlanLimits(shop);

  if (maxProducts === null) {
    return true;
  }

  return currentProductCount + additional <= maxProducts;
}

export function canCreateMonthlyOrders(
  shop: ShopPlanLike,
  currentMonthOrderCount: number,
  additional = 1,
): boolean {
  const { maxMonthlyOrders } = getPlanLimits(shop);

  if (maxMonthlyOrders === null) {
    return true;
  }

  return currentMonthOrderCount + additional <= maxMonthlyOrders;
}

export function getRemainingProductQuota(
  shop: ShopPlanLike,
  currentProductCount: number,
): number | null {
  const { maxProducts } = getPlanLimits(shop);

  if (maxProducts === null) {
    return null;
  }

  return Math.max(0, maxProducts - currentProductCount);
}

export function getRemainingMonthlyOrderQuota(
  shop: ShopPlanLike,
  currentMonthOrderCount: number,
): number | null {
  const { maxMonthlyOrders } = getPlanLimits(shop);

  if (maxMonthlyOrders === null) {
    return null;
  }

  return Math.max(0, maxMonthlyOrders - currentMonthOrderCount);
}
