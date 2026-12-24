import type {
  FulfillmentStatus,
  OrderChannel,
  PaymentStatus,
  Prisma,
} from "@/generated/prisma/client";
import {
  apiError,
  apiJson,
  handleApiError,
  readJsonBody,
  zodErrorMessage,
} from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { parseOptionalDateRange } from "@/lib/date-range";
import {
  createOrderAtomic,
  getMonthlyOrderUsage,
  withOrderNumberRetry,
} from "@/lib/services/orders";
import {
  nonCancelledFulfillmentValues,
  orderChannelValues,
  orderCreateSchema,
  paymentStatusValues,
} from "@/lib/validation/orders";

const fulfillmentFilterValues = [
  ...nonCancelledFulfillmentValues,
  "CANCELLED",
] as const;

export async function GET(request: Request) {
  try {
    const { shop } = await requireShopContext();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") ?? "").trim();
    const channel = (searchParams.get("channel") ?? "").trim();
    const paymentStatus = (searchParams.get("paymentStatus") ?? "").trim();
    const fulfillmentStatus = (
      searchParams.get("fulfillmentStatus") ?? ""
    ).trim();
    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");

    const where: Prisma.OrderWhereInput = { shopId: shop.id };

    if (channel) {
      if (!orderChannelValues.includes(channel as (typeof orderChannelValues)[number])) {
        return apiError("کانال سفارش انتخاب‌شده معتبر نیست.", 400);
      }
      where.channel = channel as OrderChannel;
    }

    if (paymentStatus) {
      if (
        !paymentStatusValues.includes(
          paymentStatus as (typeof paymentStatusValues)[number],
        ) &&
        paymentStatus !== "REFUNDED"
      ) {
        return apiError("وضعیت پرداخت انتخاب‌شده معتبر نیست.", 400);
      }
      where.paymentStatus = paymentStatus as PaymentStatus;
    }

    if (fulfillmentStatus) {
      if (
        !fulfillmentFilterValues.includes(
          fulfillmentStatus as (typeof fulfillmentFilterValues)[number],
        )
      ) {
        return apiError("وضعیت انجام سفارش انتخاب‌شده معتبر نیست.", 400);
      }
      where.fulfillmentStatus = fulfillmentStatus as FulfillmentStatus;
    }

    if (fromParam?.trim() || toParam?.trim()) {
      const { from, to } = parseOptionalDateRange(fromParam, toParam);
      const createdAt: Prisma.DateTimeFilter = {};
      if (from) createdAt.gte = from;
      if (to) createdAt.lte = to;
      if (Object.keys(createdAt).length > 0) {
        where.createdAt = createdAt;
      }
    }

    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: "insensitive" } },
        {
          customer: {
            fullName: { contains: search, mode: "insensitive" },
          },
        },
        {
          customer: {
            phone: { contains: search, mode: "insensitive" },
          },
        },
        { notes: { contains: search, mode: "insensitive" } },
      ];
    }

    const [orders, quota] = await Promise.all([
      prisma.order.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: 200,
        include: {
          customer: {
            select: { id: true, fullName: true, phone: true },
          },
          items: {
            orderBy: { id: "asc" },
            select: {
              id: true,
              quantity: true,
              lineTotal: true,
              unitSalePriceSnapshot: true,
              unitCostPriceSnapshot: true,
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
      }),
      getMonthlyOrderUsage(shop),
    ]);

    return apiJson({
      orders: orders.map((order) => ({
        ...order,
        itemCount: order.items.reduce(
          (sum, item) => sum + item.quantity,
          0,
        ),
        lineCount: order.items.length,
        itemsPreview: order.items.slice(0, 3).map((item) => ({
          id: item.id,
          quantity: item.quantity,
          productName: item.variant.product.name,
          variantTitle: item.variant.title,
          sku: item.variant.sku,
        })),
      })),
      quota,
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

    const parsed = orderCreateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const data = parsed.data;

    const order = await withOrderNumberRetry(() =>
      prisma.$transaction((tx) =>
        createOrderAtomic(tx, {
          shopId: shop.id,
          userId: user.id,
          customerId: data.customerId ?? null,
          newCustomer: data.newCustomer ?? null,
          channel: data.channel,
          paymentStatus: data.paymentStatus,
          paidAmount: data.paidAmount ?? null,
          paymentMethod: data.paymentMethod ?? null,
          paymentReference: data.paymentReference ?? null,
          shippingFee: data.shippingFee ?? 0n,
          discountAmount: data.discountAmount ?? 0n,
          notes: data.notes ?? null,
          items: data.items,
        }),
      ),
    );

    return apiJson({ order }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
