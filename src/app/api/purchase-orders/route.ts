import type { Prisma, PurchaseStatus } from "@/generated/prisma/client";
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
import { purchaseOrderCreateSchema } from "@/lib/validation/suppliers";

const purchaseStatuses: PurchaseStatus[] = ["DRAFT", "RECEIVED", "CANCELLED"];

export async function GET(request: Request) {
  try {
    const { shop } = await requireShopContext();
    const { searchParams } = new URL(request.url);
    const statusParam = (searchParams.get("status") ?? "").trim();

    const where: Prisma.PurchaseOrderWhereInput = { shopId: shop.id };

    if (statusParam) {
      if (!purchaseStatuses.includes(statusParam as PurchaseStatus)) {
        return apiError("وضعیت سفارش خرید معتبر نیست.", 400);
      }
      where.status = statusParam as PurchaseStatus;
    }

    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        supplier: { select: { id: true, name: true } },
        _count: { select: { items: true } },
      },
    });

    return apiJson({
      purchaseOrders: purchaseOrders.map(({ _count, ...po }) => ({
        ...po,
        itemCount: _count.items,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { shop } = await requireShopContext();
    const body = await readJsonBody(request);

    if (!body.ok) {
      return body.response;
    }

    const parsed = purchaseOrderCreateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const data = parsed.data;

    const purchaseOrder = await prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findFirst({
        where: { id: data.supplierId, shopId: shop.id },
        select: { id: true },
      });

      if (!supplier) {
        throw new NotFoundError("تأمین‌کننده انتخاب‌شده یافت نشد.");
      }

      const uniqueVariantIds = [...new Set(data.items.map((item) => item.variantId))];
      const variants = await tx.productVariant.findMany({
        where: { shopId: shop.id, id: { in: uniqueVariantIds } },
        select: { id: true },
      });

      if (variants.length !== uniqueVariantIds.length) {
        throw new NotFoundError("یکی از واریانت‌های انتخاب‌شده یافت نشد.");
      }

      const lines = data.items.map((item) => ({
        variantId: item.variantId,
        quantity: item.quantity,
        unitCost: item.unitCost,
        lineTotal: item.unitCost * BigInt(item.quantity),
      }));

      const extraCost = data.extraCost ?? 0n;
      const totalCost =
        lines.reduce((sum, line) => sum + line.lineTotal, 0n) + extraCost;

      return tx.purchaseOrder.create({
        data: {
          shopId: shop.id,
          supplierId: supplier.id,
          status: "DRAFT",
          extraCost,
          totalCost,
          notes: data.notes ?? null,
          items: {
            create: lines.map((line) => ({
              shopId: shop.id,
              variantId: line.variantId,
              quantity: line.quantity,
              unitCost: line.unitCost,
              lineTotal: line.lineTotal,
            })),
          },
        },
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

    return apiJson({ purchaseOrder }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
