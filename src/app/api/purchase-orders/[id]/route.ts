import { apiJson, handleApiError } from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/services/inventory";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;

    const purchaseOrder = await prisma.purchaseOrder.findFirst({
      where: { id, shopId: shop.id },
      include: {
        supplier: { select: { id: true, name: true, phone: true } },
        items: {
          orderBy: { id: "asc" },
          include: {
            variant: {
              select: {
                id: true,
                sku: true,
                title: true,
                stock: true,
                buyPrice: true,
                product: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
    });

    if (!purchaseOrder) {
      throw new NotFoundError("سفارش خرید یافت نشد.");
    }

    return apiJson({ purchaseOrder });
  } catch (error) {
    return handleApiError(error);
  }
}
