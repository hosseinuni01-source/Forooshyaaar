import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";

export class InsufficientStockError extends Error {
  readonly status = 409;
  readonly code = "INSUFFICIENT_STOCK";

  constructor(message = "موجودی کافی نیست.") {
    super(message);
    this.name = "InsufficientStockError";
  }
}

export class ValidationError extends Error {
  readonly status = 400;
  readonly code = "VALIDATION_ERROR";

  constructor(message = "اطلاعات وارد شده معتبر نیست.") {
    super(message);
    this.name = "ValidationError";
  }
}

export class InvalidStateError extends Error {
  readonly status = 409;
  readonly code = "INVALID_STATE";

  constructor(message = "وضعیت فعلی اجازه این عملیات را نمی‌دهد.") {
    super(message);
    this.name = "InvalidStateError";
  }
}

export class NotFoundError extends Error {
  readonly status = 404;
  readonly code = "NOT_FOUND";

  constructor(message = "مورد درخواستی یافت نشد.") {
    super(message);
    this.name = "NotFoundError";
  }
}

export class PlanLimitError extends Error {
  readonly status = 403;
  readonly code = "PLAN_LIMIT";

  constructor(message = "به سقف مجاز پلن فعلی رسیده‌اید.") {
    super(message);
    this.name = "PlanLimitError";
  }
}

export type InventoryMovementParams = {
  shopId: string;
  variantId: string;
  quantity: number;
  reason: string;
  referenceType?: string | null;
  referenceId?: string | null;
  userId?: string | null;
};

export function assertPositiveQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new InvalidStateError("تعداد باید عدد صحیح مثبت باشد.");
  }
}

export async function deductStockAtomic(
  tx: Prisma.TransactionClient,
  params: InventoryMovementParams,
) {
  const {
    shopId,
    variantId,
    quantity,
    reason,
    referenceType = null,
    referenceId = null,
    userId = null,
  } = params;

  assertPositiveQuantity(quantity);

  const updated = await tx.productVariant.updateMany({
    where: {
      id: variantId,
      shopId,
      stock: { gte: quantity },
    },
    data: {
      stock: { decrement: quantity },
    },
  });

  if (updated.count !== 1) {
    const existing = await tx.productVariant.findFirst({
      where: { id: variantId, shopId },
      select: { stock: true },
    });

    if (!existing) {
      throw new NotFoundError("واریانت یافت نشد.");
    }

    throw new InsufficientStockError(
      `موجودی کافی نیست. موجودی فعلی این واریانت ${existing.stock} عدد است.`,
    );
  }

  return tx.inventoryMovement.create({
    data: {
      shopId,
      variantId,
      type: "SALE_OUT",
      quantityDelta: -quantity,
      reason,
      referenceType,
      referenceId,
      createdByUserId: userId,
    },
  });
}

export async function restoreStockAtomic(
  tx: Prisma.TransactionClient,
  params: InventoryMovementParams,
) {
  const {
    shopId,
    variantId,
    quantity,
    reason,
    referenceType = null,
    referenceId = null,
    userId = null,
  } = params;

  assertPositiveQuantity(quantity);

  const updated = await tx.productVariant.updateMany({
    where: {
      id: variantId,
      shopId,
    },
    data: {
      stock: { increment: quantity },
    },
  });

  if (updated.count !== 1) {
    throw new NotFoundError("واریانت یافت نشد.");
  }

  return tx.inventoryMovement.create({
    data: {
      shopId,
      variantId,
      type: "ORDER_CANCEL_IN",
      quantityDelta: quantity,
      reason,
      referenceType,
      referenceId,
      createdByUserId: userId,
    },
  });
}

export async function adjustStockManual(params: {
  shopId: string;
  variantId: string;
  quantityDelta: number;
  reason: string;
  userId: string;
}) {
  const { shopId, variantId, quantityDelta, reason, userId } = params;
  const cleanReason = reason.trim();

  if (!cleanReason) {
    throw new InvalidStateError("ثبت دلیل تغییر موجودی الزامی است.");
  }

  if (!Number.isInteger(quantityDelta) || quantityDelta === 0) {
    throw new InvalidStateError("مقدار تغییر موجودی باید عدد صحیح غیرصفر باشد.");
  }

  return prisma.$transaction(async (tx) => {
    if (quantityDelta < 0) {
      const absoluteDelta = Math.abs(quantityDelta);

      const updated = await tx.productVariant.updateMany({
        where: {
          id: variantId,
          shopId,
          stock: { gte: absoluteDelta },
        },
        data: {
          stock: { decrement: absoluteDelta },
        },
      });

      if (updated.count !== 1) {
        const existing = await tx.productVariant.findFirst({
          where: { id: variantId, shopId },
          select: { stock: true },
        });

        if (!existing) {
          throw new NotFoundError("واریانت یافت نشد.");
        }

        throw new InsufficientStockError(
          `موجودی کافی نیست. موجودی فعلی این واریانت ${existing.stock} عدد است و کاهش ${absoluteDelta} عدد امکان‌پذیر نیست.`,
        );
      }
    } else {
      const updated = await tx.productVariant.updateMany({
        where: { id: variantId, shopId },
        data: { stock: { increment: quantityDelta } },
      });

      if (updated.count !== 1) {
        throw new NotFoundError("واریانت یافت نشد.");
      }
    }

    const movement = await tx.inventoryMovement.create({
      data: {
        shopId,
        variantId,
        type: "MANUAL_ADJUST",
        quantityDelta,
        reason: cleanReason,
        referenceType: "MANUAL_ADJUST",
        referenceId: null,
        createdByUserId: userId,
      },
    });

    const variant = await tx.productVariant.findFirst({
      where: { id: variantId, shopId },
    });

    return { variant, movement };
  });
}
