import type { Prisma } from "@/generated/prisma/client";
import {
  apiError,
  apiJson,
  handleApiError,
  readJsonBody,
  zodErrorMessage,
} from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { NotFoundError } from "@/lib/services/inventory";
import { variantUpdateSchema } from "@/lib/validation/products";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;
    const body = await readJsonBody(request);

    if (!body.ok) {
      return body.response;
    }

    if (
      typeof body.data === "object" &&
      body.data !== null &&
      "stock" in body.data
    ) {
      return apiError(
        "تغییر مستقیم موجودی از این مسیر مجاز نیست؛ برای اصلاح موجودی از «اصلاح موجودی» با ثبت دلیل استفاده کنید.",
        400,
      );
    }

    const parsed = variantUpdateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const existing = await prisma.productVariant.findFirst({
      where: { id, shopId: shop.id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundError("واریانت یافت نشد.");
    }

    const data = parsed.data;
    const updateData: Prisma.ProductVariantUncheckedUpdateInput = {};

    if (data.sku !== undefined) updateData.sku = data.sku;
    if (data.title !== undefined) updateData.title = data.title;
    if (data.attributes !== undefined) updateData.attributes = data.attributes;
    if (data.buyPrice !== undefined) updateData.buyPrice = data.buyPrice;
    if (data.salePrice !== undefined) updateData.salePrice = data.salePrice;
    if (data.minStock !== undefined) updateData.minStock = data.minStock;

    await prisma.productVariant.updateMany({
      where: { id: existing.id, shopId: shop.id },
      data: updateData,
    });

    const variant = await prisma.productVariant.findFirst({
      where: { id: existing.id, shopId: shop.id },
    });

    return apiJson({ variant });
  } catch (error) {
    return handleApiError(error, {
      uniqueMessage: "کد SKU وارد شده تکراری است. لطفاً کد دیگری انتخاب کنید.",
    });
  }
}
