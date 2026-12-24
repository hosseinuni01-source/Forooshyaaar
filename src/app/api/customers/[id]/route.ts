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
import { InvalidStateError, NotFoundError } from "@/lib/services/inventory";
import { customerUpdateSchema } from "@/lib/validation/customers";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;

    const customer = await prisma.customer.findFirst({
      where: { id, shopId: shop.id },
    });

    if (!customer) {
      throw new NotFoundError("مشتری یافت نشد.");
    }

    const orders = await prisma.order.findMany({
      where: { shopId: shop.id, customerId: customer.id },
      orderBy: { createdAt: "desc" },
      include: {
        items: {
          select: {
            id: true,
            quantity: true,
            lineTotal: true,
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

    const activeOrders = orders.filter(
      (order) => order.fulfillmentStatus !== "CANCELLED",
    );

    return apiJson({
      customer: {
        ...customer,
        orderCount: activeOrders.length,
        totalSpent: activeOrders.reduce(
          (sum, order) => sum + order.totalAmount,
          0n,
        ),
        lastOrderAt:
          activeOrders.length > 0 ? activeOrders[0].createdAt : null,
      },
      orders,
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

    const parsed = customerUpdateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const existing = await prisma.customer.findFirst({
      where: { id, shopId: shop.id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundError("مشتری یافت نشد.");
    }

    const data = parsed.data;
    const updateData: Prisma.CustomerUpdateInput = {};

    if (data.fullName !== undefined) updateData.fullName = data.fullName;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.address !== undefined) updateData.address = data.address;
    if (data.notes !== undefined) updateData.notes = data.notes;

    await prisma.customer.updateMany({
      where: { id: existing.id, shopId: shop.id },
      data: updateData,
    });

    const customer = await prisma.customer.findFirst({
      where: { id: existing.id, shopId: shop.id },
    });

    return apiJson({ customer });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;

    const existing = await prisma.customer.findFirst({
      where: { id, shopId: shop.id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundError("مشتری یافت نشد.");
    }

    const orderCount = await prisma.order.count({
      where: { shopId: shop.id, customerId: existing.id },
    });

    if (orderCount > 0) {
      throw new InvalidStateError(
        "این مشتری سابقه سفارش دارد و قابل حذف نیست.",
      );
    }

    await prisma.customer.deleteMany({
      where: { id: existing.id, shopId: shop.id },
    });

    return apiJson({ ok: true, message: "مشتری با موفقیت حذف شد." });
  } catch (error) {
    return handleApiError(error);
  }
}
