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
import { customerCreateSchema } from "@/lib/validation/customers";

export async function GET(request: Request) {
  try {
    const { shop } = await requireShopContext();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") ?? "").trim();

    const where: Prisma.CustomerWhereInput = { shopId: shop.id };

    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { address: { contains: search, mode: "insensitive" } },
      ];
    }

    const customers = await prisma.customer.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        orders: {
          where: { fulfillmentStatus: { not: "CANCELLED" } },
          select: { totalAmount: true, createdAt: true },
        },
      },
    });

    return apiJson({
      customers: customers.map(({ orders, ...customer }) => ({
        ...customer,
        orderCount: orders.length,
        totalSpent: orders.reduce((sum, order) => sum + order.totalAmount, 0n),
        lastOrderAt:
          orders.length > 0
            ? orders.reduce(
                (latest, order) =>
                  order.createdAt > latest ? order.createdAt : latest,
                orders[0].createdAt,
              )
            : null,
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

    const parsed = customerCreateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const data = parsed.data;

    const customer = await prisma.customer.create({
      data: {
        shopId: shop.id,
        fullName: data.fullName,
        phone: data.phone ?? null,
        address: data.address ?? null,
        notes: data.notes ?? null,
      },
    });

    return apiJson({ customer }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
