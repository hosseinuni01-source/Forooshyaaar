import { Prisma } from "@/generated/prisma/client";
import {
  apiError,
  apiJson,
  handleApiError,
  readJsonBody,
  zodErrorMessage,
} from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canAddProducts, getPlanLimits, getRemainingProductQuota } from "@/lib/domain/plans";
import { NotFoundError, PlanLimitError } from "@/lib/services/inventory";
import { getSoldLast30DaysByVariant } from "@/lib/services/product-metrics";
import { productCreateSchema } from "@/lib/validation/products";

export async function GET(request: Request) {
  try {
    const { shop } = await requireShopContext();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") ?? "").trim();
    const categoryId = (searchParams.get("categoryId") ?? "").trim();
    const lowStockOnly = searchParams.get("lowStock") === "true";
    const includeInactive = searchParams.get("includeInactive") === "true";

    const where: Prisma.ProductWhereInput = { shopId: shop.id };

    if (!includeInactive) {
      where.isActive = true;
    }

    if (categoryId) {
      where.categoryId = categoryId;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
        {
          variants: {
            some: {
              OR: [
                { title: { contains: search, mode: "insensitive" } },
                { sku: { contains: search, mode: "insensitive" } },
              ],
            },
          },
        },
      ];
    }

    const products = await prisma.product.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { id: true, name: true } },
        variants: { orderBy: { createdAt: "asc" } },
      },
    });

    const variantIds = products.flatMap((product) =>
      product.variants.map((variant) => variant.id),
    );
    const soldMap = await getSoldLast30DaysByVariant(shop.id, variantIds);

    const decorated = products.map((product) => ({
      ...product,
      variants: product.variants.map((variant) => ({
        ...variant,
        soldLast30Days: soldMap.get(variant.id) ?? 0,
        isLowStock: variant.stock <= variant.minStock,
      })),
    }));

    const visibleProducts = lowStockOnly
      ? decorated.filter((product) =>
          product.variants.some((variant) => variant.isLowStock),
        )
      : decorated;

    const activeProductCount = await prisma.product.count({
      where: { shopId: shop.id, isActive: true },
    });
    const limits = getPlanLimits(shop);

    return apiJson({
      products: visibleProducts,
      quota: {
        planTier: shop.planTier,
        maxProducts: limits.maxProducts,
        currentProducts: activeProductCount,
        remaining: getRemainingProductQuota(shop, activeProductCount),
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { shop, user } = await requireShopContext();
    const body = await readJsonBody(request);

    if (!body.ok) {
      return body.response;
    }

    const parsed = productCreateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const data = parsed.data;

    const product = await prisma.$transaction(async (tx) => {
      if (data.categoryId) {
        const category = await tx.category.findFirst({
          where: { id: data.categoryId, shopId: shop.id },
          select: { id: true },
        });

        if (!category) {
          throw new NotFoundError("دسته‌بندی انتخاب‌شده یافت نشد.");
        }
      }

      const activeProductCount = await tx.product.count({
        where: { shopId: shop.id, isActive: true },
      });

      if (!canAddProducts(shop, activeProductCount, 1)) {
        throw new PlanLimitError(
          `در پلن فعلی حداکثر ${shop.maxProducts} محصول فعال مجاز است. برای افزودن محصول بیشتر، پلن فروشگاه را ارتقا دهید.`,
        );
      }

      const created = await tx.product.create({
        data: {
          shopId: shop.id,
          name: data.name,
          description: data.description ?? null,
          categoryId: data.categoryId ?? null,
          unit: data.unit,
          isActive: data.isActive ?? true,
        },
        select: { id: true },
      });

      for (const variant of data.variants) {
        const createdVariant = await tx.productVariant.create({
          data: {
            shopId: shop.id,
            productId: created.id,
            sku: variant.sku,
            title: variant.title,
            attributes: variant.attributes,
            buyPrice: variant.buyPrice,
            salePrice: variant.salePrice,
            stock: variant.stock,
            minStock: variant.minStock,
          },
          select: { id: true, stock: true },
        });

        if (createdVariant.stock > 0) {
          await tx.inventoryMovement.create({
            data: {
              shopId: shop.id,
              variantId: createdVariant.id,
              type: "MANUAL_ADJUST",
              quantityDelta: createdVariant.stock,
              reason: "ثبت موجودی اولیه هنگام ایجاد محصول",
              referenceType: "PRODUCT",
              referenceId: created.id,
              createdByUserId: user.id,
            },
          });
        }
      }

      return tx.product.findFirst({
        where: { id: created.id, shopId: shop.id },
        include: {
          category: { select: { id: true, name: true } },
          variants: { orderBy: { createdAt: "asc" } },
        },
      });
    });

    return apiJson({ product }, 201);
  } catch (error) {
    return handleApiError(error, {
      uniqueMessage: "کد SKU وارد شده تکراری است. لطفاً کد دیگری انتخاب کنید.",
    });
  }
}
