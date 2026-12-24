import { prisma } from "@/lib/db";

export function getThirtyDaysAgo(now = new Date()): Date {
  return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
}

export async function getSoldLast30DaysByVariant(
  shopId: string,
  variantIds: string[],
): Promise<Map<string, number>> {
  const result = new Map<string, number>();

  if (variantIds.length === 0) {
    return result;
  }

  const items = await prisma.orderItem.findMany({
    where: {
      shopId,
      variantId: { in: variantIds },
      order: {
        fulfillmentStatus: { not: "CANCELLED" },
        createdAt: { gte: getThirtyDaysAgo() },
      },
    },
    select: { variantId: true, quantity: true },
  });

  for (const item of items) {
    result.set(item.variantId, (result.get(item.variantId) ?? 0) + item.quantity);
  }

  return result;
}
