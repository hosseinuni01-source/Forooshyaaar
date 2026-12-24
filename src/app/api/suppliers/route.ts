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
import { supplierCreateSchema } from "@/lib/validation/suppliers";

export async function GET(request: Request) {
  try {
    const { shop } = await requireShopContext();
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get("search") ?? "").trim();

    const where: Prisma.SupplierWhereInput = { shopId: shop.id };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { contactInfo: { contains: search, mode: "insensitive" } },
      ];
    }

    const suppliers = await prisma.supplier.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { purchaseOrders: true } },
      },
    });

    return apiJson({
      suppliers: suppliers.map(({ _count, ...supplier }) => ({
        ...supplier,
        purchaseOrderCount: _count.purchaseOrders,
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

    const parsed = supplierCreateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const data = parsed.data;

    const supplier = await prisma.supplier.create({
      data: {
        shopId: shop.id,
        name: data.name,
        phone: data.phone ?? null,
        contactInfo: data.contactInfo ?? null,
        notes: data.notes ?? null,
      },
      include: {
        _count: { select: { purchaseOrders: true } },
      },
    });

    const { _count, ...safeSupplier } = supplier;

    return apiJson(
      { supplier: { ...safeSupplier, purchaseOrderCount: _count.purchaseOrders } },
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
