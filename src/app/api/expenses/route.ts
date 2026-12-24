import type { ExpenseCategory, Prisma } from "@/generated/prisma/client";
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
  expenseCategoryValues,
  expenseCreateSchema,
} from "@/lib/validation/finance";

export async function GET(request: Request) {
  try {
    const { shop } = await requireShopContext();
    const { searchParams } = new URL(request.url);
    const category = (searchParams.get("category") ?? "").trim();
    const fromParam = searchParams.get("from");
    const toParam = searchParams.get("to");

    const where: Prisma.ExpenseWhereInput = { shopId: shop.id };

    if (category) {
      if (
        !expenseCategoryValues.includes(
          category as (typeof expenseCategoryValues)[number],
        )
      ) {
        return apiError("دسته هزینه انتخاب‌شده معتبر نیست.", 400);
      }
      where.category = category as ExpenseCategory;
    }

    if (fromParam?.trim() || toParam?.trim()) {
      const { from, to } = parseOptionalDateRange(fromParam, toParam);
      const incurredAt: Prisma.DateTimeFilter = {};
      if (from) incurredAt.gte = from;
      if (to) incurredAt.lte = to;
      if (Object.keys(incurredAt).length > 0) {
        where.incurredAt = incurredAt;
      }
    }

    const expenses = await prisma.expense.findMany({
      where,
      orderBy: [{ incurredAt: "desc" }, { createdAt: "desc" }],
      take: 500,
    });

    const breakdownMap = new Map<
      ExpenseCategory,
      { category: ExpenseCategory; total: bigint; count: number }
    >();
    let totalAmount = 0n;

    for (const expense of expenses) {
      totalAmount += expense.amount;
      const current = breakdownMap.get(expense.category);
      if (current) {
        current.total += expense.amount;
        current.count += 1;
      } else {
        breakdownMap.set(expense.category, {
          category: expense.category,
          total: expense.amount,
          count: 1,
        });
      }
    }

    return apiJson({
      expenses,
      totalAmount,
      categoryBreakdown: [...breakdownMap.values()].sort((a, b) => {
        if (a.total === b.total) return a.category.localeCompare(b.category);
        return a.total > b.total ? -1 : 1;
      }),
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

    const parsed = expenseCreateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const data = parsed.data;

    const expense = await prisma.expense.create({
      data: {
        shopId: shop.id,
        category: data.category,
        title: data.title,
        amount: data.amount,
        incurredAt: data.incurredAt,
        notes: data.notes ?? null,
      },
    });

    return apiJson({ expense }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
