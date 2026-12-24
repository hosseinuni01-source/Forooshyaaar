export type OrderTotalItem = {
  quantity: number;
  unitSalePrice: bigint;
};

export type OrderTotals = {
  subtotal: bigint;
  totalAmount: bigint;
};

export type ProfitOrderItem = {
  quantity: number;
  unitSalePriceSnapshot: bigint;
  unitCostPriceSnapshot: bigint;
};

export type ProfitOrder = {
  fulfillmentStatus: string;
  paidAmount: bigint;
  shippingFee: bigint;
  discountAmount: bigint;
  totalAmount: bigint;
  items: ProfitOrderItem[];
};

export type ProfitExpense = {
  amount: bigint;
};

export type ProfitSummary = {
  grossSales: bigint;
  shippingCollected: bigint;
  cogs: bigint;
  grossProfit: bigint;
  totalExpenses: bigint;
  netProfit: bigint;
  paidTotal: bigint;
  unpaidTotal: bigint;
};

export function calculateOrderTotals(
  items: OrderTotalItem[],
  shippingFee: bigint,
  discountAmount: bigint,
): OrderTotals {
  if (shippingFee < 0n || discountAmount < 0n) {
    throw new RangeError("هزینه ارسال و تخفیف نمی‌توانند منفی باشند.");
  }

  let subtotal = 0n;

  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new RangeError("تعداد هر قلم کالا باید عدد صحیح مثبت باشد.");
    }

    if (item.unitSalePrice < 0n) {
      throw new RangeError("قیمت فروش نمی‌تواند منفی باشد.");
    }

    subtotal += BigInt(item.quantity) * item.unitSalePrice;
  }

  const totalAmount = subtotal + shippingFee - discountAmount;

  if (totalAmount < 0n) {
    throw new RangeError("مبلغ تخفیف نمی‌تواند از جمع فاکتور بیشتر باشد.");
  }

  return { subtotal, totalAmount };
}

export function calculateProfitSummary(
  orders: ProfitOrder[],
  expenses: ProfitExpense[],
): ProfitSummary {
  let grossSales = 0n;
  let shippingCollected = 0n;
  let cogs = 0n;
  let paidTotal = 0n;
  let unpaidTotal = 0n;

  for (const order of orders) {
    if (order.fulfillmentStatus === "CANCELLED") {
      continue;
    }

    let itemsSubtotal = 0n;
    let orderCogs = 0n;

    for (const item of order.items) {
      itemsSubtotal +=
        BigInt(item.quantity) * item.unitSalePriceSnapshot;
      orderCogs += BigInt(item.quantity) * item.unitCostPriceSnapshot;
    }

    grossSales += itemsSubtotal - order.discountAmount;
    shippingCollected += order.shippingFee;
    cogs += orderCogs;
    paidTotal += order.paidAmount;

    const remaining = order.totalAmount - order.paidAmount;
    if (remaining > 0n) {
      unpaidTotal += remaining;
    }
  }

  const grossProfit = grossSales - cogs;
  const totalExpenses = expenses.reduce(
    (sum, expense) => sum + expense.amount,
    0n,
  );
  const netProfit = grossProfit - totalExpenses;

  return {
    grossSales,
    shippingCollected,
    cogs,
    grossProfit,
    totalExpenses,
    netProfit,
    paidTotal,
    unpaidTotal,
  };
}
