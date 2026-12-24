import { apiJson, handleApiError } from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/services/inventory";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;

    const variant = await prisma.productVariant.findFirst({
      where: { id, shopId: shop.id },
      select: { id: true, sku: true, title: true, stock: true },
    });

    if (!variant) {
      throw new NotFoundError("واریانت یافت نشد.");
    }

    const { searchParams } = new URL(request.url);
    const rawLimit = Number(searchParams.get("limit") ?? "100");
    const limit = Number.isInteger(rawLimit)
      ? Math.min(Math.max(rawLimit, 1), 200)
      : 100;

    const movements = await prisma.inventoryMovement.findMany({
      where: { shopId: shop.id, variantId: variant.id },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        createdByUser: {
          select: { id: true, fullName: true },
        },
      },
    });

    return apiJson({ variant, movements });
  } catch (error) {
    return handleApiError(error);
  }
}
