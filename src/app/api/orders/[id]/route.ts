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
import { InvalidStateError, NotFoundError, ValidationError } from "@/lib/services/inventory";
import { orderInclude, resolvePaidAmount } from "@/lib/services/orders";
import { orderUpdateSchema } from "@/lib/validation/orders";

type RouteContext = { params: Promise<{ id: string }> };

const detailOrderInclude = {
  ...orderInclude,
  customer: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      address: true,
      notes: true,
    },
  },
  items: {
    orderBy: { id: "asc" as const },
    include: {
      variant: {
        select: {
          id: true,
          sku: true,
          title: true,
          stock: true,
          salePrice: true,
          buyPrice: true,
          product: { select: { id: true, name: true, unit: true } },
        },
      },
    },
  },
} satisfies Prisma.OrderInclude;

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;

    const order = await prisma.order.findFirst({
      where: { id, shopId: shop.id },
      include: detailOrderInclude,
    });

    if (!order) {
      throw new NotFoundError("سفارش یافت نشد.");
    }

    const movements = await prisma.inventoryMovement.findMany({
      where: {
        shopId: shop.id,
        referenceType: "ORDER",
        referenceId: order.id,
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        variantId: true,
        type: true,
        quantityDelta: true,
        reason: true,
        referenceType: true,
        referenceId: true,
        createdAt: true,
      },
    });

    return apiJson({ order, movements });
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

    const parsed = orderUpdateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const data = parsed.data;

    const existing = await prisma.order.findFirst({
      where: { id, shopId: shop.id },
      select: {
        id: true,
        totalAmount: true,
        paymentStatus: true,
        paidAmount: true,
        fulfillmentStatus: true,
      },
    });

    if (!existing) {
      throw new NotFoundError("سفارش یافت نشد.");
    }

    if (existing.fulfillmentStatus === "CANCELLED") {
      throw new InvalidStateError(
        "سفارش لغوشده قابل ویرایش نیست و موجودی آن قبلاً بازگردانده شده است.",
      );
    }

    const updateData: Prisma.OrderUpdateManyMutationInput = {};

    if (data.paymentStatus !== undefined) {
      const paidAmount = resolvePaidAmount({
        paymentStatus: data.paymentStatus,
        totalAmount: existing.totalAmount,
        requestedPaidAmount:
          data.paidAmount ??
          (data.paymentStatus === "PARTIAL" ? existing.paidAmount : null),
      });

      updateData.paymentStatus = data.paymentStatus;
      updateData.paidAmount = paidAmount;
    } else if (data.paidAmount !== undefined) {
      // paidAmount alone must stay consistent with the current paymentStatus.
      if (existing.paymentStatus === "UNPAID") {
        if (data.paidAmount !== 0n) {
          throw new ValidationError(
            "برای ثبت مبلغ پرداخت‌شده، وضعیت پرداخت را روی «پرداخت جزئی» یا «پرداخت کامل» قرار دهید.",
          );
        }
        updateData.paidAmount = 0n;
      } else if (existing.paymentStatus === "PAID") {
        if (data.paidAmount !== existing.totalAmount) {
          throw new ValidationError(
            "این سفارش به صورت کامل پرداخت شده است؛ برای تغییر مبلغ، وضعیت پرداخت را نیز تغییر دهید.",
          );
        }
        updateData.paidAmount = existing.totalAmount;
      } else if (existing.paymentStatus === "PARTIAL") {
        if (
          data.paidAmount <= 0n ||
          data.paidAmount >= existing.totalAmount
        ) {
          throw new ValidationError(
            "در وضعیت پرداخت جزئی، مبلغ پرداخت‌شده باید بیشتر از صفر و کمتر از مبلغ کل سفارش باشد.",
          );
        }
        updateData.paidAmount = data.paidAmount;
      } else {
        throw new InvalidStateError("وضعیت پرداخت این سفارش قابل ویرایش نیست.");
      }
    }

    if (data.paymentMethod !== undefined) {
      updateData.paymentMethod = data.paymentMethod;
    }
    if (data.paymentReference !== undefined) {
      updateData.paymentReference = data.paymentReference;
    }
    if (data.fulfillmentStatus !== undefined) {
      updateData.fulfillmentStatus = data.fulfillmentStatus;
    }
    if (data.notes !== undefined) {
      updateData.notes = data.notes;
    }

    const updated = await prisma.order.updateMany({
      where: {
        id: existing.id,
        shopId: shop.id,
        fulfillmentStatus: { not: "CANCELLED" },
      },
      data: updateData,
    });

    if (updated.count !== 1) {
      const current = await prisma.order.findFirst({
        where: { id: existing.id, shopId: shop.id },
        select: { id: true, fulfillmentStatus: true },
      });

      if (!current) {
        throw new NotFoundError("سفارش یافت نشد.");
      }

      throw new InvalidStateError(
        "سفارش لغوشده قابل ویرایش نیست و موجودی آن قبلاً بازگردانده شده است.",
      );
    }

    const order = await prisma.order.findFirst({
      where: { id: existing.id, shopId: shop.id },
      include: detailOrderInclude,
    });

    return apiJson({ order });
  } catch (error) {
    return handleApiError(error);
  }
}
