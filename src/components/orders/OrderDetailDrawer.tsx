"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  btnDanger,
  btnPrimary,
  btnSecondary,
  ErrorBanner,
  formatFaDate,
  formatFaNumber,
  inputClass,
  labelClass,
} from "@/components/ui";
import { formatToman } from "@/lib/domain/money";
import {
  channelLabels,
  fulfillmentEditOptions,
  fulfillmentMeta,
  movementTypeLabels,
  parseAmountInput,
  paymentMeta,
  toNonNegativeBigInt,
  type CancellableOrder,
  type Order,
  type OrderMovement,
} from "@/components/orders/order-types";

type PaymentInput = "UNPAID" | "PARTIAL" | "PAID";
type FulfillmentInput = "NEW" | "PREPARING" | "SHIPPED" | "DELIVERED";

function normalizePayment(value: string): PaymentInput {
  return value === "PARTIAL" || value === "PAID" ? value : "UNPAID";
}

function normalizeFulfillment(value: string): FulfillmentInput {
  return value === "PREPARING" || value === "SHIPPED" || value === "DELIVERED"
    ? value
    : "NEW";
}

export default function OrderDetailDrawer({
  order,
  onClose,
  onUpdated,
  onRequestCancel,
}: {
  order: Order;
  onClose: () => void;
  onUpdated: (message: string) => void | Promise<void>;
  onRequestCancel: (order: CancellableOrder) => void;
}) {
  const [detail, setDetail] = useState<Order | null>(null);
  const [movements, setMovements] = useState<OrderMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadTick, setLoadTick] = useState(0);

  const [paymentStatusInput, setPaymentStatusInput] =
    useState<PaymentInput>("UNPAID");
  const [paidAmountInput, setPaidAmountInput] = useState("");
  const [paymentMethodInput, setPaymentMethodInput] = useState("");
  const [paymentReferenceInput, setPaymentReferenceInput] = useState("");
  const [fulfillmentInput, setFulfillmentInput] =
    useState<FulfillmentInput>("NEW");
  const [notesInput, setNotesInput] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/orders/${order.id}`, { cache: "no-store" })
      .then(async (response) => ({
        response,
        data: (await response.json().catch(() => null)) as {
          order?: Order;
          movements?: OrderMovement[];
          error?: string;
        } | null,
      }))
      .then(({ response, data }) => {
        if (cancelled) return;

        if (!response.ok) {
          setError(data?.error ?? "دریافت جزئیات سفارش با خطا مواجه شد.");
          setLoading(false);
          return;
        }

        const loaded = data?.order;
        if (!loaded) {
          setError("سفارش یافت نشد.");
          setLoading(false);
          return;
        }

        setDetail(loaded);
        setMovements(data?.movements ?? []);
        setPaymentStatusInput(normalizePayment(loaded.paymentStatus));
        setPaidAmountInput(
          loaded.paymentStatus === "PARTIAL" ? loaded.paidAmount : "",
        );
        setPaymentMethodInput(loaded.paymentMethod ?? "");
        setPaymentReferenceInput(loaded.paymentReference ?? "");
        setFulfillmentInput(normalizeFulfillment(loaded.fulfillmentStatus));
        setNotesInput(loaded.notes ?? "");
        setError(null);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [order.id, loadTick]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!detail) return;
    setSaveError(null);

    if (detail.fulfillmentStatus === "CANCELLED") {
      setSaveError("سفارش لغوشده قابل ویرایش نیست.");
      return;
    }

    if (paymentStatusInput === "PARTIAL") {
      const parsed = parseAmountInput(paidAmountInput);
      if (parsed === null || parsed <= 0n) {
        setSaveError(
          "در وضعیت پرداخت جزئی، مبلغ پرداخت‌شده باید عدد صحیح مثبت به تومان باشد.",
        );
        return;
      }
    }

    const payload: Record<string, unknown> = {
      paymentStatus: paymentStatusInput,
      paymentMethod: paymentMethodInput.trim() ? paymentMethodInput : null,
      paymentReference: paymentReferenceInput.trim()
        ? paymentReferenceInput
        : null,
      fulfillmentStatus: fulfillmentInput,
      notes: notesInput.trim() ? notesInput : null,
    };

    if (paymentStatusInput === "PARTIAL") {
      payload.paidAmount = paidAmountInput;
    }

    setIsSaving(true);

    try {
      const response = await fetch(`/api/orders/${detail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => null)) as {
        order?: Order;
        error?: string;
      } | null;

      if (!response.ok) {
        setSaveError(data?.error ?? "به‌روزرسانی سفارش با خطا مواجه شد.");
        return;
      }

      if (data?.order) {
        const updated = data.order;
        setDetail(updated);
        setPaymentStatusInput(normalizePayment(updated.paymentStatus));
        setPaidAmountInput(
          updated.paymentStatus === "PARTIAL" ? updated.paidAmount : "",
        );
        setPaymentMethodInput(updated.paymentMethod ?? "");
        setPaymentReferenceInput(updated.paymentReference ?? "");
        setFulfillmentInput(normalizeFulfillment(updated.fulfillmentStatus));
        setNotesInput(updated.notes ?? "");
      }

      await onUpdated("اطلاعات سفارش با موفقیت به‌روزرسانی شد.");
    } catch {
      setSaveError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSaving(false);
    }
  }

  const payment = detail ? paymentMeta[detail.paymentStatus] : null;
  const fulfillment = detail ? fulfillmentMeta[detail.fulfillmentStatus] : null;
  const subtotal = detail
    ? detail.items.reduce(
        (sum, item) => sum + toNonNegativeBigInt(item.lineTotal),
        0n,
      )
    : 0n;
  const paidAmount = detail ? toNonNegativeBigInt(detail.paidAmount) : 0n;
  const totalAmount = detail ? toNonNegativeBigInt(detail.totalAmount) : 0n;
  const remainingAmount =
    totalAmount > paidAmount ? totalAmount - paidAmount : 0n;
  const isCancelled = detail?.fulfillmentStatus === "CANCELLED";

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-start bg-slate-900/45 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="جزئیات سفارش"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        className="flex h-full w-full max-w-3xl flex-col bg-white shadow-2xl"
        dir="rtl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              جزئیات سفارش{" "}
              <span className="font-mono" dir="ltr">
                {detail?.orderNumber ?? order.orderNumber}
              </span>
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              ثبت: {formatFaDate(detail?.createdAt ?? order.createdAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5">
          {loading ? (
            <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500">
              <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />
              در حال بارگذاری جزئیات سفارش...
            </div>
          ) : error ? (
            <div className="space-y-3">
              <ErrorBanner message={error} />
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  setError(null);
                  setLoadTick((tick) => tick + 1);
                }}
                className={btnSecondary}
              >
                تلاش دوباره
              </button>
            </div>
          ) : !detail ? (
            <p className="py-12 text-center text-sm text-slate-500">
              سفارش یافت نشد.
            </p>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                  {channelLabels[detail.channel] ?? detail.channel}
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 font-medium ${
                    payment?.className ?? "bg-slate-100 text-slate-600"
                  }`}
                >
                  {payment?.label ?? detail.paymentStatus}
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 font-medium ${
                    fulfillment?.className ?? "bg-slate-100 text-slate-600"
                  }`}
                >
                  {fulfillment?.label ?? detail.fulfillmentStatus}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
                  مبلغ کل: {formatToman(detail.totalAmount)}
                </span>
              </div>

              {isCancelled ? (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs leading-6 text-red-700">
                  این سفارش لغو شده، موجودی کالاهای آن به انبار بازگردانده شده و
                  قابل ویرایش یا لغو مجدد نیست.
                </div>
              ) : null}

              <section className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                <h3 className="mb-2 text-sm font-bold text-slate-800">
                  اطلاعات مشتری
                </h3>
                <div className="grid gap-2 text-xs leading-6 text-slate-600 sm:grid-cols-2">
                  <p>
                    <span className="text-slate-400">نام: </span>
                    <span className="font-semibold text-slate-800">
                      {detail.customer.fullName}
                    </span>
                  </p>
                  <p>
                    <span className="text-slate-400">تلفن: </span>
                    <span dir="ltr">{detail.customer.phone || "—"}</span>
                  </p>
                  <p className="sm:col-span-2">
                    <span className="text-slate-400">آدرس: </span>
                    {detail.customer.address || "—"}
                  </p>
                  {detail.customer.notes ? (
                    <p className="sm:col-span-2">
                      <span className="text-slate-400">یادداشت مشتری: </span>
                      {detail.customer.notes}
                    </p>
                  ) : null}
                </div>
              </section>

              <section>
                <h3 className="mb-2 text-sm font-bold text-slate-800">
                  اقلام سفارش و اسنپ‌شات قیمت‌ها
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[640px] text-right text-xs">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5 font-medium">کالا / واریانت</th>
                        <th className="px-3 py-2.5 font-medium">تعداد</th>
                        <th className="px-3 py-2.5 font-medium">
                          قیمت فروش لحظه ثبت
                        </th>
                        <th className="px-3 py-2.5 font-medium">
                          بهای تمام‌شده لحظه ثبت
                        </th>
                        <th className="px-3 py-2.5 font-medium">جمع</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {detail.items.map((item) => (
                        <tr key={item.id} className="align-top">
                          <td className="px-3 py-2.5">
                            <p className="font-semibold text-slate-800">
                              {item.variant.product.name}
                            </p>
                            <p className="mt-0.5 text-slate-500">
                              {item.variant.title}{" "}
                              <span
                                className="font-mono text-[10px] text-slate-400"
                                dir="ltr"
                              >
                                ({item.variant.sku})
                              </span>
                            </p>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                            {formatFaNumber(item.quantity)}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                            {formatToman(item.unitSalePriceSnapshot)}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                            {formatToman(item.unitCostPriceSnapshot)}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap font-semibold text-slate-800">
                            {formatToman(item.lineTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">جمع اقلام</span>
                    <span className="font-medium text-slate-800">
                      {formatToman(subtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">هزینه ارسال</span>
                    <span className="font-medium text-slate-800">
                      {formatToman(detail.shippingFee)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">تخفیف</span>
                    <span className="font-medium text-slate-800">
                      {formatToman(detail.discountAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">مبلغ کل سفارش</span>
                    <span className="font-bold text-slate-900">
                      {formatToman(detail.totalAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">مبلغ پرداخت‌شده</span>
                    <span className="font-medium text-emerald-700">
                      {formatToman(detail.paidAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">باقی‌مانده پرداخت</span>
                    <span
                      className={`font-medium ${
                        remainingAmount > 0n
                          ? "text-red-600"
                          : "text-slate-700"
                      }`}
                    >
                      {formatToman(remainingAmount)}
                    </span>
                  </div>
                </div>
                {detail.paymentMethod || detail.paymentReference ? (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200 pt-3 text-xs text-slate-500">
                    {detail.paymentMethod ? (
                      <span>روش پرداخت: {detail.paymentMethod}</span>
                    ) : null}
                    {detail.paymentReference ? (
                      <span dir="ltr">
                        پیگیری: {detail.paymentReference}
                      </span>
                    ) : null}
                  </div>
                ) : null}
                {detail.notes ? (
                  <p className="mt-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs leading-6 text-slate-600">
                    یادداشت سفارش: {detail.notes}
                  </p>
                ) : null}
              </section>

              {movements.length > 0 ? (
                <section>
                  <h3 className="mb-2 text-sm font-bold text-slate-800">
                    گردش‌های انبار مرتبط با سفارش
                  </h3>
                  <div className="space-y-2">
                    {movements.map((movement) => (
                      <div
                        key={movement.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-slate-800">
                            {movementTypeLabels[movement.type] ?? movement.type}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {movement.reason} — {formatFaDate(movement.createdAt)}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
                            movement.quantityDelta < 0
                              ? "bg-red-50 text-red-700"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                          dir="ltr"
                        >
                          {movement.quantityDelta > 0 ? "+" : ""}
                          {movement.quantityDelta}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              {!isCancelled ? (
                <section className="rounded-2xl border border-slate-200 p-4">
                  <h3 className="mb-3 text-sm font-bold text-slate-800">
                    ویرایش وضعیت پرداخت و انجام سفارش
                  </h3>
                  <form className="space-y-4" onSubmit={handleSave} noValidate>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="detail-payment-status" className={labelClass}>
                          وضعیت پرداخت
                        </label>
                        <select
                          id="detail-payment-status"
                          value={paymentStatusInput}
                          onChange={(event) =>
                            setPaymentStatusInput(
                              event.target.value as PaymentInput,
                            )
                          }
                          className={inputClass}
                        >
                          <option value="UNPAID">پرداخت‌نشده</option>
                          <option value="PARTIAL">پرداخت جزئی</option>
                          <option value="PAID">پرداخت کامل</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="detail-fulfillment" className={labelClass}>
                          وضعیت انجام سفارش
                        </label>
                        <select
                          id="detail-fulfillment"
                          value={fulfillmentInput}
                          onChange={(event) =>
                            setFulfillmentInput(
                              event.target.value as FulfillmentInput,
                            )
                          }
                          className={inputClass}
                        >
                          {fulfillmentEditOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      {paymentStatusInput === "PARTIAL" ? (
                        <div>
                          <label htmlFor="detail-paid-amount" className={labelClass}>
                            مبلغ پرداخت‌شده (تومان) *
                          </label>
                          <input
                            id="detail-paid-amount"
                            value={paidAmountInput}
                            onChange={(event) =>
                              setPaidAmountInput(event.target.value)
                            }
                            inputMode="numeric"
                            dir="ltr"
                            className={`${inputClass} text-left`}
                          />
                          <p className="mt-1 text-[11px] text-slate-400">
                            باید بیشتر از صفر و کمتر از مبلغ کل (
                            {formatToman(detail.totalAmount)}) باشد.
                          </p>
                        </div>
                      ) : (
                        <div className="flex items-end">
                          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-500">
                            {paymentStatusInput === "PAID"
                              ? `مبلغ پرداخت‌شده برابر مبلغ کل سفارش (${formatToman(
                                  detail.totalAmount,
                                )}) ثبت می‌شود.`
                              : "مبلغ پرداخت‌شده صفر ثبت می‌شود."}
                          </p>
                        </div>
                      )}
                      <div>
                        <label htmlFor="detail-payment-method" className={labelClass}>
                          روش پرداخت
                        </label>
                        <input
                          id="detail-payment-method"
                          value={paymentMethodInput}
                          onChange={(event) =>
                            setPaymentMethodInput(event.target.value)
                          }
                          className={inputClass}
                          placeholder="کارت به کارت، درگاه، نقدی..."
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="detail-payment-reference"
                          className={labelClass}
                        >
                          شماره پیگیری پرداخت
                        </label>
                        <input
                          id="detail-payment-reference"
                          value={paymentReferenceInput}
                          onChange={(event) =>
                            setPaymentReferenceInput(event.target.value)
                          }
                          dir="ltr"
                          className={`${inputClass} text-left`}
                          placeholder="اختیاری"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="detail-notes" className={labelClass}>
                          یادداشت سفارش
                        </label>
                        <textarea
                          id="detail-notes"
                          value={notesInput}
                          onChange={(event) => setNotesInput(event.target.value)}
                          rows={2}
                          className={inputClass}
                        />
                      </div>
                    </div>

                    {saveError ? <ErrorBanner message={saveError} /> : null}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        onClick={() => onRequestCancel(detail)}
                        className={btnDanger}
                      >
                        لغو سفارش و بازگشت موجودی
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={onClose}
                          className={btnSecondary}
                        >
                          بستن
                        </button>
                        <button
                          type="submit"
                          disabled={isSaving}
                          className={btnPrimary}
                        >
                          {isSaving ? "در حال ذخیره..." : "ذخیره تغییرات"}
                        </button>
                      </div>
                    </div>
                  </form>
                </section>
              ) : (
                <div className="flex justify-end border-t border-slate-100 pt-4">
                  <button type="button" onClick={onClose} className={btnSecondary}>
                    بستن
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
