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
import { NotFoundError } from "@/lib/services/inventory";
import { expenseUpdateSchema } from "@/lib/validation/finance";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;
    const body = await readJsonBody(request);

    if (!body.ok) {
      return body.response;
    }

    const parsed = expenseUpdateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const existing = await prisma.expense.findFirst({
      where: { id, shopId: shop.id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundError("هزینه یافت نشد.");
    }

    const data = parsed.data;
    const updateData: Prisma.ExpenseUpdateManyMutationInput = {};

    if (data.category !== undefined) updateData.category = data.category;
    if (data.title !== undefined) updateData.title = data.title;
    if (data.amount !== undefined) updateData.amount = data.amount;
    if (data.incurredAt !== undefined) updateData.incurredAt = data.incurredAt;
    if (data.notes !== undefined) updateData.notes = data.notes;

    await prisma.expense.updateMany({
      where: { id: existing.id, shopId: shop.id },
      data: updateData,
    });

    const expense = await prisma.expense.findFirst({
      where: { id: existing.id, shopId: shop.id },
    });

    return apiJson({ expense });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { shop } = await requireShopContext();
    const { id } = await context.params;

    const existing = await prisma.expense.findFirst({
      where: { id, shopId: shop.id },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundError("هزینه یافت نشد.");
    }

    await prisma.expense.deleteMany({
      where: { id: existing.id, shopId: shop.id },
    });

    return apiJson({ ok: true, message: "هزینه با موفقیت حذف شد." });
  } catch (error) {
    return handleApiError(error);
  }
}
