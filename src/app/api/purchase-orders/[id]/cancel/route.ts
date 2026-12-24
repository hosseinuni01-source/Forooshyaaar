import { apiJson, handleApiError } from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { InvalidStateError, NotFoundError } from "@/lib/services/inventory";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;

    const purchaseOrder = await prisma.$transaction(async (tx) => {
      const existing = await tx.purchaseOrder.findFirst({
        where: { id, shopId: shop.id },
        select: { id: true, status: true },
      });

      if (!existing) {
        throw new NotFoundError("سفارش خرید یافت نشد.");
      }

      if (existing.status !== "DRAFT") {
        throw new InvalidStateError(
          "فقط سفارش‌های خرید پیش‌نویس قابل لغو هستند.",
        );
      }

      const updated = await tx.purchaseOrder.updateMany({
        where: { id: existing.id, shopId: shop.id, status: "DRAFT" },
        data: { status: "CANCELLED" },
      });

      if (updated.count !== 1) {
        throw new InvalidStateError(
          "این سفارش خرید قبلاً دریافت یا لغو شده است.",
        );
      }

      return tx.purchaseOrder.findFirst({
        where: { id: existing.id, shopId: shop.id },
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
          },
        },
      });
    });

    return apiJson({ purchaseOrder });
  } catch (error) {
    return handleApiError(error);
  }
}
