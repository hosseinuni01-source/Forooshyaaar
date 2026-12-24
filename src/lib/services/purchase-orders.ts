import { prisma } from "@/lib/db";
import { calculateWeightedAverageCost } from "@/lib/domain/inventory";
import {
  InvalidStateError,
  NotFoundError,
} from "@/lib/services/inventory";

export async function receivePurchaseOrder(params: {
  shopId: string;
  purchaseOrderId: string;
  userId: string;
}) {
  const { shopId, purchaseOrderId, userId } = params;

  return prisma.$transaction(async (tx) => {
    const existing = await tx.purchaseOrder.findFirst({
      where: { id: purchaseOrderId, shopId },
      select: { id: true, status: true },
    });

    if (!existing) {
      throw new NotFoundError("سفارش خرید یافت نشد.");
    }

    if (existing.status !== "DRAFT") {
      throw new InvalidStateError(
        "فقط سفارش‌های خرید در وضعیت پیش‌نویس قابل دریافت هستند.",
      );
    }

    const claimed = await tx.purchaseOrder.updateMany({
      where: {
        id: purchaseOrderId,
        shopId,
        status: "DRAFT",
      },
      data: {
        status: "RECEIVED",
        receivedAt: new Date(),
      },
    });

    if (claimed.count !== 1) {
      throw new InvalidStateError(
        "این سفارش خرید قبلاً دریافت یا لغو شده است.",
      );
    }

    const purchaseOrder = await tx.purchaseOrder.findFirst({
      where: { id: purchaseOrderId, shopId },
      include: {
        items: {
          orderBy: { id: "asc" },
        },
      },
    });

    if (!purchaseOrder) {
      throw new NotFoundError("سفارش خرید یافت نشد.");
    }

    for (const item of purchaseOrder.items) {
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        throw new InvalidStateError("تعداد یکی از اقلام سفارش خرید نامعتبر است.");
      }

      const variant = await tx.productVariant.findFirst({
        where: { id: item.variantId, shopId },
        select: { id: true, stock: true, buyPrice: true },
      });

      if (!variant) {
        throw new NotFoundError("یکی از واریانت‌های سفارش خرید یافت نشد.");
      }

      const newBuyPrice = calculateWeightedAverageCost(
        variant.stock,
        variant.buyPrice,
        item.quantity,
        item.unitCost,
      );

      const updated = await tx.productVariant.updateMany({
        where: { id: variant.id, shopId },
        data: {
          stock: { increment: item.quantity },
          buyPrice: newBuyPrice,
        },
      });

      if (updated.count !== 1) {
        throw new NotFoundError("یکی از واریانت‌های سفارش خرید یافت نشد.");
      }

      await tx.inventoryMovement.create({
        data: {
          shopId,
          variantId: variant.id,
          type: "PURCHASE_IN",
          quantityDelta: item.quantity,
          reason: `دریافت کالا از سفارش خرید ${purchaseOrder.id}`,
          referenceType: "PURCHASE_ORDER",
          referenceId: purchaseOrder.id,
          createdByUserId: userId,
        },
      });
    }

    return tx.purchaseOrder.findFirst({
      where: { id: purchaseOrderId, shopId },
      include: {
        supplier: { select: { id: true, name: true } },
        items: {
          include: {
            variant: {
              select: {
                id: true,
                sku: true,
                title: true,
                product: { select: { id: true, name: true } },
              },
            },
          },
          orderBy: { id: "asc" },
        },
      },
    });
  });
}
