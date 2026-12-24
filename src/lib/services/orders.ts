import { randomInt } from "node:crypto";
import type { OrderChannel, PaymentStatus, Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/db";
import { getMonthRange } from "@/lib/date-range";
import { calculateOrderTotals } from "@/lib/domain/finance";
import { canCreateMonthlyOrders } from "@/lib/domain/plans";
import {
  deductStockAtomic,
  InvalidStateError,
  NotFoundError,
  PlanLimitError,
  restoreStockAtomic,
  ValidationError,
} from "@/lib/services/inventory";

export type NewOrderCustomerInput = {
  fullName: string;
  phone?: string | null;
  address?: string | null;
  notes?: string | null;
};

export type CreateOrderAtomicInput = {
  shopId: string;
  userId?: string | null;
  customerId?: string | null;
  newCustomer?: NewOrderCustomerInput | null;
  channel: OrderChannel;
  paymentStatus?: PaymentStatus;
  paidAmount?: bigint | null;
  paymentMethod?: string | null;
  paymentReference?: string | null;
  shippingFee?: bigint;
  discountAmount?: bigint;
  notes?: string | null;
  items: Array<{ variantId: string; quantity: number }>;
  now?: Date;
};

export const orderInclude = {
  customer: {
    select: { id: true, fullName: true, phone: true, address: true },
  },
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
} satisfies Prisma.OrderInclude;

export type OrderWithDetails = Prisma.OrderGetPayload<{
  include: typeof orderInclude;
}>;

const ORDER_NUMBER_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function randomOrderSuffix(length = 4): string {
  let suffix = "";
  for (let index = 0; index < length; index += 1) {
    suffix += ORDER_NUMBER_ALPHABET[randomInt(ORDER_NUMBER_ALPHABET.length)];
  }
  return suffix;
}

export function generateOrderNumber(now = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");
  return `MF-${year}${month}${day}-${randomOrderSuffix(4)}`;
}

async function pickOrderNumber(
  tx: Prisma.TransactionClient,
  shopId: string,
  now: Date,
): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = generateOrderNumber(now);
    const existing = await tx.order.findUnique({
      where: { shopId_orderNumber: { shopId, orderNumber: candidate } },
      select: { id: true },
    });

    if (!existing) {
      return candidate;
    }
  }

  return `MF-${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}${String(now.getUTCDate()).padStart(2, "0")}-${randomOrderSuffix(8)}`;
}

function getPrismaErrorCode(error: unknown): string | null {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  ) {
    return (error as { code: string }).code;
  }

  return null;
}

export function isUniqueConstraintError(error: unknown): boolean {
  return getPrismaErrorCode(error) === "P2002";
}

/**
 * Retries a transaction when the generated orderNumber collides with another
 * order in the same shop. Any other error is rethrown immediately.
 */
export async function withOrderNumberRetry<T>(
  run: () => Promise<T>,
  maxAttempts = 4,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      return await run();
    } catch (error) {
      if (!isUniqueConstraintError(error)) {
        throw error;
      }
      lastError = error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("ثبت سفارش پس از چند تلاش ناموفق ماند.");
}

/**
 * Normalizes paidAmount for a payment status and validates PARTIAL payments.
 * New orders may not be created as REFUNDED.
 */
export function resolvePaidAmount(params: {
  paymentStatus: PaymentStatus;
  totalAmount: bigint;
  requestedPaidAmount?: bigint | null;
  fallbackPaidAmount?: bigint | null;
}): bigint {
  const {
    paymentStatus,
    totalAmount,
    requestedPaidAmount = null,
    fallbackPaidAmount = null,
  } = params;

  switch (paymentStatus) {
    case "UNPAID":
      return 0n;
    case "PAID":
      return totalAmount;
    case "PARTIAL": {
      const paidAmount = requestedPaidAmount ?? fallbackPaidAmount;

      if (paidAmount === null || paidAmount <= 0n || paidAmount >= totalAmount) {
        throw new ValidationError(
          "در وضعیت پرداخت جزئی، مبلغ پرداخت‌شده باید بیشتر از صفر و کمتر از مبلغ کل سفارش باشد.",
        );
      }

      return paidAmount;
    }
    case "REFUNDED":
      throw new ValidationError(
        "ثبت وضعیت پرداخت «بازپرداخت‌شده» فقط از طریق لغو سفارش امکان‌پذیر است.",
      );
  }
}

export async function createOrderAtomic(
  tx: Prisma.TransactionClient,
  input: CreateOrderAtomicInput,
): Promise<OrderWithDetails> {
  const now = input.now ?? new Date();
  const { shopId } = input;

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new ValidationError("حداقل یک قلم کالا برای ثبت سفارش لازم است.");
  }

  if (input.items.length > 100) {
    throw new ValidationError("حداکثر ۱۰۰ قلم کالا در هر سفارش مجاز است.");
  }

  const seenVariantIds = new Set<string>();
  for (const item of input.items) {
    if (typeof item.variantId !== "string" || !item.variantId.trim()) {
      throw new ValidationError("شناسه واریانت وارد شده معتبر نیست.");
    }

    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new ValidationError("تعداد هر قلم کالا باید عدد صحیح مثبت باشد.");
    }

    if (seenVariantIds.has(item.variantId)) {
      throw new ValidationError(
        "هر واریانت فقط یک بار می‌تواند در یک سفارش قرار بگیرد؛ تعداد را در همان قلم افزایش دهید.",
      );
    }

    seenVariantIds.add(item.variantId);
  }

  // 1. Monthly order quota (FREE shops are capped; PRO is unlimited).
  const shop = await tx.shop.findUnique({
    where: { id: shopId },
    select: { planTier: true, maxProducts: true, maxMonthlyOrders: true },
  });

  if (!shop) {
    throw new NotFoundError("فروشگاه یافت نشد.");
  }

  const { start, end } = getMonthRange(now);
  const currentMonthOrderCount = await tx.order.count({
    where: {
      shopId,
      fulfillmentStatus: { not: "CANCELLED" },
      createdAt: { gte: start, lt: end },
    },
  });

  if (!canCreateMonthlyOrders(shop, currentMonthOrderCount, 1)) {
    throw new PlanLimitError(
      `به سقف سفارش‌های ماهانه پلن فعلی (${shop.maxMonthlyOrders} سفارش) رسیده‌اید. برای ثبت سفارش بیشتر، پلن فروشگاه را ارتقا دهید.`,
    );
  }

  // 2. Resolve customer strictly inside this shop (existing or quick-create).
  let customerId: string;

  if (input.customerId) {
    const customer = await tx.customer.findFirst({
      where: { id: input.customerId, shopId },
      select: { id: true },
    });

    if (!customer) {
      throw new NotFoundError("مشتری انتخاب‌شده یافت نشد.");
    }

    customerId = customer.id;
  } else if (input.newCustomer) {
    const fullName = input.newCustomer.fullName.trim();

    if (fullName.length < 2) {
      throw new ValidationError("نام مشتری باید حداقل ۲ نویسه باشد.");
    }

    const createdCustomer = await tx.customer.create({
      data: {
        shopId,
        fullName,
        phone: input.newCustomer.phone?.trim() || null,
        address: input.newCustomer.address?.trim() || null,
        notes: input.newCustomer.notes?.trim() || null,
      },
      select: { id: true },
    });

    customerId = createdCustomer.id;
  } else {
    throw new ValidationError(
      "مشتری سفارش مشخص نشده است؛ مشتری موجود را انتخاب کنید یا مشتری جدید بسازید.",
    );
  }

  // 3. Load variants scoped by shop and snapshot current prices.
  const variantIds = input.items.map((item) => item.variantId);
  const variants = await tx.productVariant.findMany({
    where: { shopId, id: { in: variantIds } },
    select: {
      id: true,
      salePrice: true,
      buyPrice: true,
      title: true,
      sku: true,
      product: { select: { name: true, isActive: true } },
    },
  });

  if (variants.length !== variantIds.length) {
    throw new NotFoundError("یکی از واریانت‌های انتخاب‌شده یافت نشد.");
  }

  const variantById = new Map(variants.map((variant) => [variant.id, variant]));

  const lines = input.items.map((item) => {
    const variant = variantById.get(item.variantId);

    if (!variant) {
      throw new NotFoundError("یکی از واریانت‌های انتخاب‌شده یافت نشد.");
    }

    if (!variant.product.isActive) {
      throw new InvalidStateError(
        `محصول «${variant.product.name}» غیرفعال شده است و امکان ثبت سفارش برای آن وجود ندارد.`,
      );
    }

    return {
      variantId: variant.id,
      quantity: item.quantity,
      unitSalePriceSnapshot: variant.salePrice,
      unitCostPriceSnapshot: variant.buyPrice,
      lineTotal: variant.salePrice * BigInt(item.quantity),
    };
  });

  const shippingFee = input.shippingFee ?? 0n;
  const discountAmount = input.discountAmount ?? 0n;

  if (shippingFee < 0n) {
    throw new ValidationError("هزینه ارسال نمی‌تواند منفی باشد.");
  }

  if (discountAmount < 0n) {
    throw new ValidationError("مبلغ تخفیف نمی‌تواند منفی باشد.");
  }

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0n);

  if (discountAmount > subtotal) {
    throw new ValidationError(
      "مبلغ تخفیف نمی‌تواند از جمع اقلام سفارش بیشتر باشد.",
    );
  }

  // 4. Server-side totals via the shared domain engine.
  const totals = calculateOrderTotals(
    lines.map((line) => ({
      quantity: line.quantity,
      unitSalePrice: line.unitSalePriceSnapshot,
    })),
    shippingFee,
    discountAmount,
  );

  const paymentStatus = input.paymentStatus ?? "UNPAID";
  const paidAmount = resolvePaidAmount({
    paymentStatus,
    totalAmount: totals.totalAmount,
    requestedPaidAmount: input.paidAmount ?? null,
  });

  // 5. Create the order with unique per-shop order number.
  const orderNumber = await pickOrderNumber(tx, shopId, now);

  const order = await tx.order.create({
    data: {
      shopId,
      customerId,
      orderNumber,
      channel: input.channel,
      paymentStatus,
      paidAmount,
      paymentMethod: cleanOptionalText(input.paymentMethod),
      paymentReference: cleanOptionalText(input.paymentReference),
      fulfillmentStatus: "NEW",
      shippingFee,
      discountAmount,
      totalAmount: totals.totalAmount,
      notes: cleanOptionalText(input.notes),
      items: {
        create: lines.map((line) => ({
          shopId,
          variantId: line.variantId,
          quantity: line.quantity,
          unitSalePriceSnapshot: line.unitSalePriceSnapshot,
          unitCostPriceSnapshot: line.unitCostPriceSnapshot,
          lineTotal: line.lineTotal,
        })),
      },
    },
    include: orderInclude,
  });

  // 6. Atomically deduct stock for every line; any failure rolls back the
  // whole order (including the order number claim and customer creation).
  for (const line of lines) {
    await deductStockAtomic(tx, {
      shopId,
      variantId: line.variantId,
      quantity: line.quantity,
      reason: `فروش سفارش ${orderNumber}`,
      referenceType: "ORDER",
      referenceId: order.id,
      userId: input.userId ?? null,
    });
  }

  return order;
}

export async function cancelOrderAtomic(
  shopId: string,
  orderId: string,
  options: { markRefunded?: boolean; userId?: string | null } = {},
): Promise<OrderWithDetails> {
  return prisma.$transaction(async (tx) => {
    // Conditional transition prevents double-restock under concurrent cancel.
    const transitioned = await tx.order.updateMany({
      where: {
        id: orderId,
        shopId,
        fulfillmentStatus: { not: "CANCELLED" },
      },
      data: {
        fulfillmentStatus: "CANCELLED",
        ...(options.markRefunded
          ? { paymentStatus: "REFUNDED" as const }
          : {}),
      },
    });

    if (transitioned.count !== 1) {
      const existing = await tx.order.findFirst({
        where: { id: orderId, shopId },
        select: { id: true, fulfillmentStatus: true },
      });

      if (!existing) {
        throw new NotFoundError("سفارش یافت نشد.");
      }

      throw new InvalidStateError("این سفارش قبلاً لغو شده است.");
    }

    const order = await tx.order.findFirst({
      where: { id: orderId, shopId },
      include: orderInclude,
    });

    if (!order) {
      throw new NotFoundError("سفارش یافت نشد.");
    }

    for (const item of order.items) {
      await restoreStockAtomic(tx, {
        shopId,
        variantId: item.variantId,
        quantity: item.quantity,
        reason: `لغو سفارش ${order.orderNumber} و بازگشت موجودی`,
        referenceType: "ORDER",
        referenceId: order.id,
        userId: options.userId ?? null,
      });
    }

    return order;
  });
}

export async function getMonthlyOrderUsage(
  shop: { id: string; planTier: "FREE" | "PRO"; maxProducts: number; maxMonthlyOrders: number },
  now = new Date(),
) {
  const { start, end } = getMonthRange(now);
  const used = await prisma.order.count({
    where: {
      shopId: shop.id,
      fulfillmentStatus: { not: "CANCELLED" },
      createdAt: { gte: start, lt: end },
    },
  });

  if (shop.planTier === "PRO") {
    return { planTier: shop.planTier, used, limit: null, remaining: null };
  }

  return {
    planTier: shop.planTier,
    used,
    limit: shop.maxMonthlyOrders,
    remaining: Math.max(0, shop.maxMonthlyOrders - used),
  };
}

function cleanOptionalText(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}
