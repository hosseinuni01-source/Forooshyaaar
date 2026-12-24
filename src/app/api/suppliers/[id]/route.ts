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
import { supplierUpdateSchema } from "@/lib/validation/suppliers";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;

    const supplier = await prisma.supplier.findFirst({
      where: { id, shopId: shop.id },
      include: {
        purchaseOrders: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            status: true,
            totalCost: true,
            createdAt: true,
            receivedAt: true,
            _count: { select: { items: true } },
          },
        },
      },
    });

    if (!supplier) {
      throw new NotFoundError("تأمین‌کننده یافت نشد.");
    }

    const { purchaseOrders, ...safeSupplier } = supplier;

    return apiJson({
      supplier: {
        ...safeSupplier,
        purchaseOrderCount: purchaseOrders.length,
      },
      purchaseOrders: purchaseOrders.map(({ _count, ...po }) => ({
        ...po,
        itemCount: _count.items,
      })),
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

    const parsed = supplierUpdateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const existing = await prisma.supplier.findFirst({
      where: { id, shopId: shop.id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundError("تأمین‌کننده یافت نشد.");
    }

    const data = parsed.data;
    const updateData: Prisma.SupplierUpdateInput = {};

    if (data.name !== undefined) updateData.name = data.name;
    if (data.phone !== undefined) updateData.phone = data.phone;
    if (data.contactInfo !== undefined) updateData.contactInfo = data.contactInfo;
    if (data.notes !== undefined) updateData.notes = data.notes;

    await prisma.supplier.updateMany({
      where: { id: existing.id, shopId: shop.id },
      data: updateData,
    });

    const supplier = await prisma.supplier.findFirst({
      where: { id: existing.id, shopId: shop.id },
      include: { _count: { select: { purchaseOrders: true } } },
    });

    if (!supplier) {
      throw new NotFoundError("تأمین‌کننده یافت نشد.");
    }

    const { _count, ...safeSupplier } = supplier;

    return apiJson({
      supplier: { ...safeSupplier, purchaseOrderCount: _count.purchaseOrders },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;

    const existing = await prisma.supplier.findFirst({
      where: { id, shopId: shop.id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundError("تأمین‌کننده یافت نشد.");
    }

    const purchaseOrderCount = await prisma.purchaseOrder.count({
      where: { shopId: shop.id, supplierId: existing.id },
    });

    if (purchaseOrderCount > 0) {
      throw new InvalidStateError(
        "این تأمین‌کننده در سفارش‌های خرید استفاده شده و قابل حذف نیست.",
      );
    }

    await prisma.supplier.deleteMany({
      where: { id: existing.id, shopId: shop.id },
    });

    return apiJson({ ok: true, message: "تأمین‌کننده با موفقیت حذف شد." });
  } catch (error) {
    return handleApiError(error);
  }
}
