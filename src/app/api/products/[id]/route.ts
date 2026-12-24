import type { Prisma } from "@/generated/prisma/client";
import {
  apiJson,
  handleApiError,
  readJsonBody,
  zodErrorMessage,
  apiError,
} from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/services/inventory";
import { getSoldLast30DaysByVariant } from "@/lib/services/product-metrics";
import { productUpdateSchema } from "@/lib/validation/products";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;

    const product = await prisma.product.findFirst({
      where: { id, shopId: shop.id },
      include: {
        category: { select: { id: true, name: true } },
        variants: { orderBy: { createdAt: "asc" } },
      },
    });

    if (!product) {
      throw new NotFoundError("محصول یافت نشد.");
    }

    const soldMap = await getSoldLast30DaysByVariant(
      shop.id,
      product.variants.map((variant) => variant.id),
    );

    return apiJson({
      product: {
        ...product,
        variants: product.variants.map((variant) => ({
          ...variant,
          soldLast30Days: soldMap.get(variant.id) ?? 0,
          isLowStock: variant.stock <= variant.minStock,
        })),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;
    const body = await readJsonBody(request);

    if (!body.ok) {
      return body.response;
    }

    const parsed = productUpdateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const existing = await prisma.product.findFirst({
      where: { id, shopId: shop.id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundError("محصول یافت نشد.");
    }

    const data = parsed.data;

    if (data.categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: data.categoryId, shopId: shop.id },
        select: { id: true },
      });

      if (!category) {
        throw new NotFoundError("دسته‌بندی انتخاب‌شده یافت نشد.");
      }
    }

    const updateData: Prisma.ProductUncheckedUpdateInput = {};

    if (data.name !== undefined) updateData.name = data.name;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.categoryId !== undefined) updateData.categoryId = data.categoryId;
    if (data.unit !== undefined) updateData.unit = data.unit;
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    await prisma.product.updateMany({
      where: { id: existing.id, shopId: shop.id },
      data: updateData,
    });

    const product = await prisma.product.findFirst({
      where: { id: existing.id, shopId: shop.id },
      include: {
        category: { select: { id: true, name: true } },
        variants: { orderBy: { createdAt: "asc" } },
      },
    });

    return apiJson({ product });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;

    const product = await prisma.product.findFirst({
      where: { id, shopId: shop.id },
      include: { variants: { select: { id: true } } },
    });

    if (!product) {
      throw new NotFoundError("محصول یافت نشد.");
    }

    const variantIds = product.variants.map((variant) => variant.id);

    const [orderItemCount, purchaseItemCount, movementCount] =
      await Promise.all([
        prisma.orderItem.count({
          where: { shopId: shop.id, variantId: { in: variantIds } },
        }),
        prisma.purchaseOrderItem.count({
          where: { shopId: shop.id, variantId: { in: variantIds } },
        }),
        prisma.inventoryMovement.count({
          where: { shopId: shop.id, variantId: { in: variantIds } },
        }),
      ]);

    if (orderItemCount > 0 || purchaseItemCount > 0 || movementCount > 0) {
      await prisma.product.updateMany({
        where: { id: product.id, shopId: shop.id },
        data: { isActive: false },
      });

      const updated = await prisma.product.findFirst({
        where: { id: product.id, shopId: shop.id },
        include: {
          category: { select: { id: true, name: true } },
          variants: { orderBy: { createdAt: "asc" } },
        },
      });

      return apiJson({
        mode: "deactivated",
        message:
          "این محصول سابقه سفارش یا گردش انبار دارد؛ به‌جای حذف، غیرفعال شد.",
        product: updated,
      });
    }

    await prisma.product.deleteMany({
      where: { id: product.id, shopId: shop.id },
    });

    return apiJson({
      mode: "deleted",
      message: "محصول با موفقیت حذف شد.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
