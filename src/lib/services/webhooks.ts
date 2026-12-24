import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { PaymentStatus, Prisma } from "@/generated/prisma/client";
import { AuthError } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { serializeBigInts } from "@/lib/domain/money";
import {
  InsufficientStockError,
  InvalidStateError,
  NotFoundError,
  PlanLimitError,
  ValidationError,
} from "@/lib/services/inventory";
import {
  createOrderAtomic,
  isUniqueConstraintError,
  type NewOrderCustomerInput,
  type OrderWithDetails,
} from "@/lib/services/orders";

export const WEBHOOK_ENDPOINT_PATH = "/api/integrations/webhook";
export const WEBHOOK_INVENTORY_PATH = "/api/integrations/inventory";

export type WebhookSource = "INSTAGRAM" | "WHATSAPP" | "TELEGRAM" | "WEB";

export type WebhookOrderPayload = {
  source: WebhookSource;
  externalEventId: string;
  customer: {
    fullName: string;
    phone?: string | null;
    address?: string | null;
  };
  items: Array<{ sku: string; quantity: number }>;
  shippingFee?: bigint;
  discountAmount?: bigint;
  paymentStatus?: PaymentStatus;
  paidAmount?: bigint;
  paymentMethod?: string | null;
  paymentReference?: string | null;
  notes?: string | null;
};

export type WebhookProcessingResult = {
  duplicate: boolean;
  status: string;
  orderId: string | null;
  eventId: string | null;
  errorMessage: string | null;
  order?: OrderWithDetails;
};

export function generateWebhookToken(): string {
  return `mf_wh_${randomBytes(24).toString("hex")}`;
}

export function hashWebhookToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function webhookTokenPrefix(token: string): string {
  return token.slice(0, 10);
}

export async function rotateWebhookToken(shopId: string) {
  const webhookToken = generateWebhookToken();
  const webhookTokenHash = hashWebhookToken(webhookToken);
  const prefix = webhookTokenPrefix(webhookToken);

  await prisma.shop.update({
    where: { id: shopId },
    data: { webhookTokenHash, webhookTokenPrefix: prefix },
    select: { id: true },
  });

  return { webhookToken, webhookTokenPrefix: prefix };
}

export async function getWebhookConfig(shopId: string) {
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { webhookTokenHash: true, webhookTokenPrefix: true },
  });

  if (!shop) {
    throw new NotFoundError("فروشگاه یافت نشد.");
  }

  return {
    hasToken: Boolean(shop.webhookTokenHash),
    webhookTokenPrefix: shop.webhookTokenPrefix ?? null,
    endpointPath: WEBHOOK_ENDPOINT_PATH,
    inventorySyncPath: WEBHOOK_INVENTORY_PATH,
  };
}

const WEBHOOK_TOKEN_PATTERN = /^mf_wh_[a-f0-9]{48}$/;

/**
 * Validates the X-Webhook-Token header. The token is hashed and looked up by
 * hash, then compared to the stored hash using timingSafeEqual. The raw token
 * is never stored. Suspended shops are rejected with 403.
 */
export async function verifyWebhookToken(rawToken: string | null | undefined) {
  if (!rawToken) {
    throw new AuthError(
      401,
      "WEBHOOK_TOKEN_MISSING",
      "هدر X-Webhook-Token ارسال نشده است.",
    );
  }

  const token = rawToken.trim();

  if (!WEBHOOK_TOKEN_PATTERN.test(token)) {
    throw new AuthError(
      401,
      "WEBHOOK_TOKEN_INVALID",
      "توکن وب‌هوک نامعتبر است.",
    );
  }

  const candidateHash = hashWebhookToken(token);
  const shop = await prisma.shop.findFirst({
    where: { webhookTokenHash: candidateHash },
    select: { id: true, name: true, status: true, webhookTokenHash: true },
  });

  if (!shop?.webhookTokenHash) {
    throw new AuthError(
      401,
      "WEBHOOK_TOKEN_INVALID",
      "توکن وب‌هوک نامعتبر یا منقضی شده است.",
    );
  }

  const candidateBuffer = Buffer.from(candidateHash, "hex");
  const storedBuffer = Buffer.from(shop.webhookTokenHash, "hex");

  if (
    candidateBuffer.length !== storedBuffer.length ||
    !timingSafeEqual(candidateBuffer, storedBuffer)
  ) {
    throw new AuthError(
      401,
      "WEBHOOK_TOKEN_INVALID",
      "توکن وب‌هوک نامعتبر است.",
    );
  }

  if (shop.status !== "ACTIVE") {
    throw new AuthError(
      403,
      "SHOP_SUSPENDED",
      "فروشگاه تعلیق شده است و سرویس وب‌هوک آن غیرفعال است.",
    );
  }

  return { id: shop.id, name: shop.name, status: shop.status };
}

function buildStoredPayload(payload: WebhookOrderPayload): Prisma.InputJsonValue {
  // BigInt fields are not valid JSON, so stringify then re-parse to strip
  // undefined properties and keep a plain JSON snapshot of the incoming event.
  return JSON.parse(
    JSON.stringify(serializeBigInts(payload)),
  ) as Prisma.InputJsonValue;
}

function duplicateResult(event: {
  id: string;
  status: string;
  orderId: string | null;
  errorMessage: string | null;
}): WebhookProcessingResult {
  return {
    duplicate: true,
    status: event.status,
    orderId: event.orderId,
    eventId: event.id,
    errorMessage: event.errorMessage,
  };
}

function isBusinessRuleError(error: unknown): boolean {
  return (
    error instanceof ValidationError ||
    error instanceof RangeError ||
    error instanceof NotFoundError ||
    error instanceof InvalidStateError ||
    error instanceof InsufficientStockError ||
    error instanceof PlanLimitError
  );
}

async function resolveWebhookCustomerAndItems(
  tx: Prisma.TransactionClient,
  shopId: string,
  payload: WebhookOrderPayload,
) {
  const phone = payload.customer.phone?.trim() || null;
  let customerId: string | null = null;
  let newCustomer: NewOrderCustomerInput | null = null;

  if (phone) {
    const existingCustomer = await tx.customer.findFirst({
      where: { shopId, phone },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });

    if (existingCustomer) {
      customerId = existingCustomer.id;
    }
  }

  if (!customerId) {
    newCustomer = {
      fullName: payload.customer.fullName,
      phone,
      address: payload.customer.address?.trim() || null,
    };
  }

  const skus = [
    ...new Set(payload.items.map((item) => item.sku.trim()).filter(Boolean)),
  ];
  const variants = await tx.productVariant.findMany({
    where: { shopId, sku: { in: skus } },
    select: { id: true, sku: true },
  });
  const variantBySku = new Map(variants.map((variant) => [variant.sku, variant]));

  const items = payload.items.map((item) => {
    const sku = item.sku.trim();

    if (!sku) {
      throw new ValidationError("کد SKU هر قلم سفارش الزامی است.");
    }

    if (!Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new ValidationError("تعداد هر قلم باید عدد صحیح مثبت باشد.");
    }

    const variant = variantBySku.get(sku);

    if (!variant) {
      throw new NotFoundError(
        `کالایی با کد SKU «${sku}» در این فروشگاه یافت نشد.`,
      );
    }

    return { variantId: variant.id, quantity: item.quantity };
  });

  return { customerId, newCustomer, items };
}

async function persistFailedWebhookEvent(params: {
  shopId: string;
  source: string;
  externalEventId: string;
  payload: Prisma.InputJsonValue;
  errorMessage: string;
}) {
  try {
    await prisma.webhookEvent.upsert({
      where: {
        shopId_source_externalEventId: {
          shopId: params.shopId,
          source: params.source,
          externalEventId: params.externalEventId,
        },
      },
      create: {
        shopId: params.shopId,
        source: params.source,
        externalEventId: params.externalEventId,
        payload: params.payload,
        status: "FAILED",
        errorMessage: params.errorMessage,
      },
      // Never overwrite a concurrent successful/processed event.
      update: {},
    });
  } catch (persistError) {
    console.error(
      "Failed to persist FAILED WebhookEvent:",
      persistError instanceof Error ? persistError.message : persistError,
    );
  }
}

export async function processIncomingWebhookOrder(params: {
  shopId: string;
  payload: WebhookOrderPayload;
}): Promise<WebhookProcessingResult> {
  const { shopId, payload } = params;
  const storedPayload = buildStoredPayload(payload);

  // Fast idempotency check before opening a transaction.
  const existingEvent = await prisma.webhookEvent.findUnique({
    where: {
      shopId_source_externalEventId: {
        shopId,
        source: payload.source,
        externalEventId: payload.externalEventId,
      },
    },
    select: { id: true, status: true, orderId: true, errorMessage: true },
  });

  if (existingEvent) {
    return duplicateResult(existingEvent);
  }

  const maxAttempts = 4;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    let phase: "claim" | "process" | "finalize" = "claim";

    try {
      const result = await prisma.$transaction(async (tx) => {
        // Claiming the event inside the same transaction makes simultaneous
        // duplicate deliveries collide on the unique constraint.
        const event = await tx.webhookEvent.create({
          data: {
            shopId,
            source: payload.source,
            externalEventId: payload.externalEventId,
            payload: storedPayload,
            status: "PROCESSING",
          },
          select: { id: true },
        });
        phase = "process";

        const resolved = await resolveWebhookCustomerAndItems(
          tx,
          shopId,
          payload,
        );

        const order = await createOrderAtomic(tx, {
          shopId,
          userId: null,
          customerId: resolved.customerId,
          newCustomer: resolved.newCustomer,
          channel: payload.source,
          paymentStatus: payload.paymentStatus ?? "UNPAID",
          paidAmount: payload.paidAmount ?? null,
          paymentMethod: payload.paymentMethod ?? null,
          paymentReference: payload.paymentReference ?? null,
          shippingFee: payload.shippingFee ?? 0n,
          discountAmount: payload.discountAmount ?? 0n,
          notes: payload.notes ?? null,
          items: resolved.items,
        });
        phase = "finalize";

        await tx.webhookEvent.update({
          where: { id: event.id },
          data: {
            status: "PROCESSED",
            orderId: order.id,
            errorMessage: null,
          },
        });

        return { eventId: event.id, order };
      });

      return {
        duplicate: false,
        status: "PROCESSED",
        orderId: result.order.id,
        eventId: result.eventId,
        errorMessage: null,
        order: result.order,
      };
    } catch (error) {
      if (phase === "claim" && isUniqueConstraintError(error)) {
        const winner = await prisma.webhookEvent.findUnique({
          where: {
            shopId_source_externalEventId: {
              shopId,
              source: payload.source,
              externalEventId: payload.externalEventId,
            },
          },
          select: { id: true, status: true, orderId: true, errorMessage: true },
        });

        if (winner) {
          return duplicateResult(winner);
        }

        throw error;
      }

      if (phase !== "claim" && isUniqueConstraintError(error)) {
        // Order number collision: transaction rolled back (including the event
        // claim), so retry with a freshly generated order number.
        if (attempt < maxAttempts - 1) {
          continue;
        }
        throw error;
      }

      if (isBusinessRuleError(error)) {
        const errorMessage =
          error instanceof Error && error.message
            ? error.message
            : "پردازش سفارش وب‌هوک به دلیل خطای قوانین کسب‌وکار ناموفق بود.";

        await persistFailedWebhookEvent({
          shopId,
          source: payload.source,
          externalEventId: payload.externalEventId,
          payload: storedPayload,
          errorMessage,
        });
      }

      throw error;
    }
  }

  throw new Error("پردازش سفارش وب‌هوک پس از چند تلاش ناموفق ماند.");
}

export async function listWebhookEvents(shopId: string) {
  return prisma.webhookEvent.findMany({
    where: { shopId },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true,
      source: true,
      externalEventId: true,
      status: true,
      orderId: true,
      errorMessage: true,
      createdAt: true,
      payload: true,
      order: {
        select: {
          id: true,
          orderNumber: true,
          totalAmount: true,
          fulfillmentStatus: true,
          paymentStatus: true,
        },
      },
    },
  });
}

export async function getInventorySnapshot(shopId: string, sku?: string) {
  const shop = await prisma.shop.findUnique({
    where: { id: shopId },
    select: { name: true },
  });

  if (!shop) {
    throw new NotFoundError("فروشگاه یافت نشد.");
  }

  const variants = await prisma.productVariant.findMany({
    where: {
      shopId,
      ...(sku ? { sku } : {}),
    },
    orderBy: { sku: "asc" },
    select: {
      sku: true,
      title: true,
      stock: true,
      salePrice: true,
      updatedAt: true,
      product: { select: { name: true, isActive: true } },
    },
  });

  return {
    shopName: shop.name,
    items: variants.map((variant) => ({
      sku: variant.sku,
      productName: variant.product.name,
      title: variant.title,
      stock: variant.stock,
      salePrice: variant.salePrice,
      isActive: variant.product.isActive,
      updatedAt: variant.updatedAt,
    })),
  };
}
