/**
 * Weighted-average cost per unit after receiving new stock, rounded to the
 * nearest whole Toman using integer BigInt math only.
 */
export function calculateWeightedAverageCost(
  oldStock: number,
  oldBuyPrice: bigint,
  receivedQty: number,
  receivedUnitCost: bigint,
): bigint {
  if (!Number.isInteger(receivedQty) || receivedQty <= 0) {
    throw new RangeError("تعداد دریافتی باید عدد صحیح مثبت باشد.");
  }

  if (receivedUnitCost < 0n || (oldStock > 0 && oldBuyPrice < 0n)) {
    throw new RangeError("قیمت خرید نمی‌تواند منفی باشد.");
  }

  if (oldStock <= 0) {
    return receivedUnitCost;
  }

  const oldQty = BigInt(oldStock);
  const newQty = BigInt(receivedQty);
  const totalQty = oldQty + newQty;
  const numerator = oldQty * oldBuyPrice + newQty * receivedUnitCost;

  return (numerator + totalQty / 2n) / totalQty;
}
