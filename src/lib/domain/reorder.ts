export type ReorderInput = {
  soldUnitsInPeriod: number;
  periodDays: number;
  currentStock: number;
  minStock: number;
  leadTimeDays: number;
  safetyBufferDays: number;
};

export type ReorderResult = {
  salesVelocityPerDay: number;
  daysOfStockLeft: number | null;
  coverageDays: number;
  targetStock: number;
  suggestedReorderQty: number;
  isLowStock: boolean;
  explanation: string;
};

function formatFaNumber(value: number, fractionDigits = 1): string {
  return new Intl.NumberFormat("fa-IR", {
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

export function buildReorderExplanation(
  input: ReorderInput,
  result: Omit<ReorderResult, "explanation">,
): string {
  const daysLeftText =
    result.daysOfStockLeft === null
      ? "با توجه به نبود فروش در این بازه، روزهای باقی‌مانده موجودی قابل تخمین نیست"
      : `با این سرعت، موجودی فعلی حدود ${formatFaNumber(result.daysOfStockLeft)} روز کفایت می‌کند`;

  return [
    `در ${formatFaNumber(input.periodDays, 0)} روز گذشته ${formatFaNumber(input.soldUnitsInPeriod, 0)} عدد فروش ثبت شده است (سرعت فروش ${formatFaNumber(result.salesVelocityPerDay, 2)} عدد در روز).`,
    `موجودی فعلی ${formatFaNumber(input.currentStock, 0)} عدد است و ${daysLeftText}.`,
    `دوره پوشش با احتساب زمان تأمین (${formatFaNumber(input.leadTimeDays, 0)} روز) و ذخیره احتیاطی (${formatFaNumber(input.safetyBufferDays, 0)} روز) برابر ${formatFaNumber(result.coverageDays, 0)} روز است؛ بنابراین موجودی هدف ${formatFaNumber(result.targetStock, 0)} عدد و مقدار پیشنهادی برای سفارش ${formatFaNumber(result.suggestedReorderQty, 0)} عدد است.`,
  ].join(" ");
}

export function calculateReorder(input: ReorderInput): ReorderResult {
  const {
    soldUnitsInPeriod,
    periodDays,
    currentStock,
    minStock,
    leadTimeDays,
    safetyBufferDays,
  } = input;

  if (!Number.isFinite(periodDays) || periodDays <= 0) {
    throw new RangeError("بازه زمانی محاسبه موجودی باید بزرگ‌تر از صفر باشد.");
  }

  if (
    !Number.isFinite(soldUnitsInPeriod) ||
    !Number.isFinite(currentStock) ||
    !Number.isFinite(minStock) ||
    !Number.isFinite(leadTimeDays) ||
    !Number.isFinite(safetyBufferDays) ||
    soldUnitsInPeriod < 0 ||
    currentStock < 0 ||
    minStock < 0 ||
    leadTimeDays < 0 ||
    safetyBufferDays < 0
  ) {
    throw new RangeError("مقادیر ورودی محاسبه سفارش مجدد نامعتبر است.");
  }

  const salesVelocityPerDay = soldUnitsInPeriod / periodDays;
  const daysOfStockLeft =
    salesVelocityPerDay > 0 ? currentStock / salesVelocityPerDay : null;
  const coverageDays = leadTimeDays + safetyBufferDays;
  const targetStock = Math.max(
    minStock,
    Math.ceil(salesVelocityPerDay * coverageDays),
  );
  const suggestedReorderQty = Math.max(0, targetStock - currentStock);
  const isLowStock = currentStock <= minStock;

  const baseResult = {
    salesVelocityPerDay,
    daysOfStockLeft,
    coverageDays,
    targetStock,
    suggestedReorderQty,
    isLowStock,
  };

  return {
    ...baseResult,
    explanation: buildReorderExplanation(input, baseResult),
  };
}
