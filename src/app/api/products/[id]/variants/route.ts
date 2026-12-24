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
import { variantCreateSchema } from "@/lib/validation/products";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { shop, user } = await requireShopContext();
    const { id: productId } = await context.params;
    const body = await readJsonBody(request);

    if (!body.ok) {
      return body.response;
    }

    const parsed = variantCreateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const variant = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: productId, shopId: shop.id },
        select: { id: true },
      });

      if (!product) {
        throw new NotFoundError("محصول یافت نشد.");
      }

      const data = parsed.data;

      const created = await tx.productVariant.create({
        data: {
          shopId: shop.id,
          productId: product.id,
          sku: data.sku,
          title: data.title,
          attributes: data.attributes,
          buyPrice: data.buyPrice,
          salePrice: data.salePrice,
          stock: data.stock,
          minStock: data.minStock,
        },
      });

      if (created.stock > 0) {
        await tx.inventoryMovement.create({
          data: {
            shopId: shop.id,
            variantId: created.id,
            type: "MANUAL_ADJUST",
            quantityDelta: created.stock,
            reason: "ثبت موجودی اولیه هنگام افزودن واریانت",
            referenceType: "PRODUCT_VARIANT",
            referenceId: created.id,
            createdByUserId: user.id,
          },
        });
      }

      return created;
    });

    return apiJson({ variant }, 201);
  } catch (error) {
    return handleApiError(error, {
      uniqueMessage: "کد SKU وارد شده تکراری است. لطفاً کد دیگری انتخاب کنید.",
    });
  }
}
