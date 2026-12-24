import type { ExpenseCategory, Prisma } from "@/generated/prisma/client";
import { apiJson, handleApiError } from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { resolveFinancePeriod } from "@/lib/date-range";
import { calculateProfitSummary } from "@/lib/domain/finance";

export async function GET(request: Request) {
  try {
    const { shop } = await requireShopContext();
    const { searchParams } = new URL(request.url);
    const period = resolveFinancePeriod({
      days: searchParams.get("days"),
      from: searchParams.get("from"),
      to: searchParams.get("to"),
    });

    const orderWhere: Prisma.OrderWhereInput = {
      shopId: shop.id,
      fulfillmentStatus: { not: "CANCELLED" },
    };
    const expenseWhere: Prisma.ExpenseWhereInput = { shopId: shop.id };

    if (period.from || period.to) {
      const dateFilter: Prisma.DateTimeFilter = {};
      if (period.from) dateFilter.gte = period.from;
      if (period.to) dateFilter.lte = period.to;

      orderWhere.createdAt = dateFilter;
      expenseWhere.incurredAt = dateFilter;
    }

    const [orders, expenses] = await Promise.all([
      prisma.order.findMany({
        where: orderWhere,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNumber: true,
          paymentStatus: true,
          fulfillmentStatus: true,
          paidAmount: true,
          shippingFee: true,
          discountAmount: true,
          totalAmount: true,
          createdAt: true,
          customer: {
            select: { id: true, fullName: true, phone: true },
          },
          items: {
            select: {
              quantity: true,
              unitSalePriceSnapshot: true,
              unitCostPriceSnapshot: true,
            },
          },
        },
      }),
      prisma.expense.findMany({
        where: expenseWhere,
        select: { category: true, amount: true },
      }),
    ]);

    const summary = calculateProfitSummary(
      orders.map((order) => ({
        fulfillmentStatus: order.fulfillmentStatus,
        paidAmount: order.paidAmount,
        shippingFee: order.shippingFee,
        discountAmount: order.discountAmount,
        totalAmount: order.totalAmount,
        items: order.items.map((item) => ({
          quantity: item.quantity,
          unitSalePriceSnapshot: item.unitSalePriceSnapshot,
          unitCostPriceSnapshot: item.unitCostPriceSnapshot,
        })),
      })),
      expenses.map((expense) => ({ amount: expense.amount })),
    );

    const breakdownMap = new Map<
      ExpenseCategory,
      { category: ExpenseCategory; total: bigint; count: number }
    >();

    for (const expense of expenses) {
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

    const categoryBreakdown = [...breakdownMap.values()].sort((a, b) => {
      if (a.total === b.total) return a.category.localeCompare(b.category);
      return a.total > b.total ? -1 : 1;
    });

    const receivables = orders
      .filter(
        (order) =>
          (order.paymentStatus === "UNPAID" ||
            order.paymentStatus === "PARTIAL") &&
          order.totalAmount - order.paidAmount > 0n,
      )
      .map((order) => ({
        id: order.id,
        orderNumber: order.orderNumber,
        customer: order.customer,
        paymentStatus: order.paymentStatus,
        totalAmount: order.totalAmount,
        paidAmount: order.paidAmount,
        remaining: order.totalAmount - order.paidAmount,
        createdAt: order.createdAt,
      }));

    return apiJson({
      ...summary,
      period: {
        days: period.days,
        from: period.from,
        to: period.to,
      },
      categoryBreakdown,
      receivables,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
