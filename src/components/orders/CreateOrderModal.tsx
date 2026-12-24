"use client";

import { useEffect, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import {
  btnPrimary,
  btnSecondary,
  ErrorBanner,
  formatFaNumber,
  inputClass,
  labelClass,
} from "@/components/ui";
import { formatToman } from "@/lib/domain/money";
import {
  channelLabels,
  channelOptions,
  parseOptionalAmountInput,
  type CatalogProduct,
  type CustomerOption,
} from "@/components/orders/order-types";

type ItemDraft = { variantId: string; quantity: string };

export default function CreateOrderModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (message: string) => void | Promise<void>;
}) {
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [catalog, setCatalog] = useState<CatalogProduct[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [optionsTick, setOptionsTick] = useState(0);

  const [customerMode, setCustomerMode] = useState<"existing" | "new">(
    "existing",
  );
  const [customerId, setCustomerId] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newAddress, setNewAddress] = useState("");

  const [channel, setChannel] = useState("INSTAGRAM");
  const [items, setItems] = useState<ItemDraft[]>([
    { variantId: "", quantity: "1" },
  ]);
  const [shippingFee, setShippingFee] = useState("0");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [paymentStatus, setPaymentStatus] = useState<
    "UNPAID" | "PARTIAL" | "PAID"
  >("UNPAID");
  const [paidAmount, setPaidAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [notes, setNotes] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetch("/api/customers", { cache: "no-store" }).then(async (response) => ({
        response,
        data: (await response.json().catch(() => null)) as {
          customers?: CustomerOption[];
          error?: string;
        } | null,
      })),
      fetch("/api/products", { cache: "no-store" }).then(async (response) => ({
        response,
        data: (await response.json().catch(() => null)) as {
          products?: CatalogProduct[];
          error?: string;
        } | null,
      })),
    ])
      .then(([customersResult, productsResult]) => {
        if (cancelled) return;

        if (!customersResult.response.ok) {
          setOptionsError(
            customersResult.data?.error ??
              "دریافت فهرست مشتریان با خطا مواجه شد.",
          );
        } else {
          setCustomers(customersResult.data?.customers ?? []);
        }

        if (!productsResult.response.ok) {
          setOptionsError(
            productsResult.data?.error ??
              "دریافت فهرست محصولات با خطا مواجه شد.",
          );
        } else {
          setCatalog(productsResult.data?.products ?? []);
        }

        setOptionsLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setOptionsError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
        setOptionsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [optionsTick]);

  const allVariants = catalog.flatMap((product) =>
    product.variants.map((variant) => ({
      ...variant,
      productName: product.name,
      unit: product.unit,
    })),
  );

  function findVariant(variantId: string) {
    return allVariants.find((variant) => variant.id === variantId);
  }

  function updateItem(index: number, patch: Partial<ItemDraft>) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    );
  }

  let previewSubtotal = 0n;
  let previewValid = true;

  for (const item of items) {
    const variant = findVariant(item.variantId);
    const quantity = Number(item.quantity);

    if (
      !variant ||
      item.quantity.trim() === "" ||
      !Number.isInteger(quantity) ||
      quantity < 1
    ) {
      previewValid = false;
      break;
    }

    previewSubtotal += BigInt(variant.salePrice) * BigInt(quantity);
  }

  const shippingBig = parseOptionalAmountInput(shippingFee);
  const discountBig = parseOptionalAmountInput(discountAmount);

  if (shippingBig === null || discountBig === null) {
    previewValid = false;
  }

  let previewTotal: bigint | null = null;

  if (previewValid && shippingBig !== null && discountBig !== null) {
    if (discountBig > previewSubtotal) {
      previewValid = false;
    } else {
      previewTotal = previewSubtotal + shippingBig - discountBig;
    }
  }

  const previewPaid =
    paymentStatus === "UNPAID"
      ? 0n
      : paymentStatus === "PAID"
        ? previewTotal
        : parseOptionalAmountInput(paidAmount);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (customerMode === "existing" && !customerId) {
      setError("مشتری را انتخاب کنید یا گزینه «مشتری جدید» را بزنید.");
      return;
    }

    if (customerMode === "new" && newFullName.trim().length < 2) {
      setError("نام و نام خانوادگی مشتری جدید باید حداقل ۲ نویسه باشد.");
      return;
    }

    if (items.length === 0) {
      setError("حداقل یک قلم کالا برای ثبت سفارش لازم است.");
      return;
    }

    const seenVariants = new Set<string>();
    for (const item of items) {
      const quantity = Number(item.quantity);
      if (!item.variantId) {
        setError("کالای هر قلم را انتخاب کنید.");
        return;
      }
      if (
        item.quantity.trim() === "" ||
        !Number.isInteger(quantity) ||
        quantity < 1
      ) {
        setError("تعداد هر قلم باید عدد صحیح مثبت باشد.");
        return;
      }
      if (seenVariants.has(item.variantId)) {
        setError(
          "هر واریانت فقط یک بار می‌تواند در سفارش باشد؛ تعداد همان قلم را افزایش دهید.",
        );
        return;
      }
      seenVariants.add(item.variantId);
    }

    if (!previewValid) {
      setError(
        "تعداد اقلام، هزینه ارسال، تخفیف یا مبلغ پرداختی واردشده نامعتبر است.",
      );
      return;
    }

    const payload: Record<string, unknown> = {
      channel,
      paymentStatus,
      paymentMethod: paymentMethod.trim() ? paymentMethod : null,
      paymentReference: paymentReference.trim() ? paymentReference : null,
      shippingFee: shippingFee.trim() === "" ? "0" : shippingFee.trim(),
      discountAmount:
        discountAmount.trim() === "" ? "0" : discountAmount.trim(),
      notes: notes.trim() ? notes : null,
      items: items.map((item) => ({
        variantId: item.variantId,
        quantity: Number(item.quantity),
      })),
    };

    if (customerMode === "existing") {
      payload.customerId = customerId;
    } else {
      payload.newCustomer = {
        fullName: newFullName,
        phone: newPhone.trim() ? newPhone : null,
        address: newAddress.trim() ? newAddress : null,
      };
    }

    if (paymentStatus === "PARTIAL") {
      payload.paidAmount = paidAmount.trim() === "" ? "0" : paidAmount.trim();
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => null)) as {
        order?: { orderNumber: string };
        error?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "ثبت سفارش با خطا مواجه شد.");
        return;
      }

      await onCreated(
        `سفارش ${data?.order?.orderNumber ?? ""} با موفقیت ثبت شد و موجودی کالاها کسر شد.`.trim(),
      );
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      title="ثبت سریع سفارش"
      subtitle="قیمت فروش، بهای تمام‌شده و موجودی در سرور و به‌صورت اتمیک ثبت می‌شوند."
      onClose={onClose}
      size="xl"
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        {optionsError ? (
          <div className="space-y-2">
            <ErrorBanner message={optionsError} />
            <button
              type="button"
              onClick={() => {
                setOptionsLoading(true);
                setOptionsError(null);
                setOptionsTick((tick) => tick + 1);
              }}
              className={btnSecondary}
            >
              تلاش دوباره
            </button>
          </div>
        ) : null}

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-800">مشتری</h3>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setCustomerMode("existing")}
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  customerMode === "existing"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                مشتری موجود
              </button>
              <button
                type="button"
                onClick={() => setCustomerMode("new")}
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  customerMode === "new"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                + مشتری جدید
              </button>
            </div>
          </div>

          {optionsLoading ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
              در حال بارگذاری مشتریان و کالاها...
            </p>
          ) : customerMode === "existing" ? (
            customers.length === 0 ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
                هنوز مشتری ثبت‌شده‌ای وجود ندارد.
                <button
                  type="button"
                  onClick={() => setCustomerMode("new")}
                  className="mx-1 font-semibold underline"
                >
                  مشتری جدید بسازید
                </button>
              </div>
            ) : (
              <select
                aria-label="انتخاب مشتری"
                value={customerId}
                onChange={(event) => setCustomerId(event.target.value)}
                className={inputClass}
              >
                <option value="">انتخاب مشتری</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.fullName}
                    {customer.phone ? ` — ${customer.phone}` : ""}
                  </option>
                ))}
              </select>
            )
          ) : (
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="new-customer-name" className={labelClass}>
                  نام و نام خانوادگی *
                </label>
                <input
                  id="new-customer-name"
                  value={newFullName}
                  onChange={(event) => setNewFullName(event.target.value)}
                  className={inputClass}
                  placeholder="مثلاً سارا محمدی"
                />
              </div>
              <div>
                <label htmlFor="new-customer-phone" className={labelClass}>
                  شماره تلفن
                </label>
                <input
                  id="new-customer-phone"
                  value={newPhone}
                  onChange={(event) => setNewPhone(event.target.value)}
                  dir="ltr"
                  className={`${inputClass} text-left`}
                  placeholder="09120000000"
                />
              </div>
              <div>
                <label htmlFor="new-customer-address" className={labelClass}>
                  آدرس
                </label>
                <input
                  id="new-customer-address"
                  value={newAddress}
                  onChange={(event) => setNewAddress(event.target.value)}
                  className={inputClass}
                  placeholder="شهر، خیابان..."
                />
              </div>
            </div>
          )}
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="order-channel" className={labelClass}>
              کانال فروش *
            </label>
            <select
              id="order-channel"
              value={channel}
              onChange={(event) => setChannel(event.target.value)}
              className={inputClass}
            >
              {channelOptions.map((option) => (
                <option key={option} value={option}>
                  {channelLabels[option]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="order-payment-status" className={labelClass}>
              وضعیت پرداخت *
            </label>
            <select
              id="order-payment-status"
              value={paymentStatus}
              onChange={(event) =>
                setPaymentStatus(
                  event.target.value as "UNPAID" | "PARTIAL" | "PAID",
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
            <label htmlFor="order-payment-method" className={labelClass}>
              روش پرداخت
            </label>
            <input
              id="order-payment-method"
              value={paymentMethod}
              onChange={(event) => setPaymentMethod(event.target.value)}
              className={inputClass}
              placeholder="کارت به کارت، درگاه، نقدی..."
            />
          </div>
          <div>
            <label htmlFor="order-payment-ref" className={labelClass}>
              شماره پیگیری پرداخت
            </label>
            <input
              id="order-payment-ref"
              value={paymentReference}
              onChange={(event) => setPaymentReference(event.target.value)}
              dir="ltr"
              className={`${inputClass} text-left`}
              placeholder="اختیاری"
            />
          </div>
        </section>

        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-800">اقلام سفارش</h3>
            <button
              type="button"
              onClick={() =>
                setItems((current) => [
                  ...current,
                  { variantId: "", quantity: "1" },
                ])
              }
              className={btnSecondary}
            >
              + افزودن قلم
            </button>
          </div>

          {!optionsLoading && allVariants.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 px-4 py-4 text-xs leading-6 text-slate-500">
              هنوز واریانتی ثبت نشده است. ابتدا از بخش «محصولات و موجودی» محصول و
              واریانت ایجاد کنید.
            </p>
          ) : null}

          {items.map((item, index) => {
            const variant = findVariant(item.variantId);
            const quantity = Number(item.quantity);
            const lineTotal =
              variant && Number.isInteger(quantity) && quantity > 0
                ? BigInt(variant.salePrice) * BigInt(quantity)
                : null;

            return (
              <div
                key={index}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-600">
                    قلم {formatFaNumber(index + 1)}
                  </p>
                  {items.length > 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setItems((current) =>
                          current.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                      className="text-xs font-medium text-red-600 hover:underline"
                    >
                      حذف قلم
                    </button>
                  ) : null}
                </div>

                <div className="grid gap-3 sm:grid-cols-[2.2fr_0.7fr_1fr]">
                  <div>
                    <label className={labelClass}>کالا / واریانت *</label>
                    <select
                      value={item.variantId}
                      onChange={(event) =>
                        updateItem(index, { variantId: event.target.value })
                      }
                      className={inputClass}
                    >
                      <option value="">انتخاب کالا</option>
                      {allVariants.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.productName} — {option.title} ({option.sku})
                        </option>
                      ))}
                    </select>
                    {variant ? (
                      <p className="mt-1.5 text-[11px] text-slate-500">
                        موجودی فعلی: {formatFaNumber(variant.stock)} {variant.unit}{" "}
                        — قیمت فروش: {formatToman(variant.salePrice)}
                      </p>
                    ) : null}
                  </div>
                  <div>
                    <label className={labelClass}>تعداد *</label>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={item.quantity}
                      onChange={(event) =>
                        updateItem(index, { quantity: event.target.value })
                      }
                      dir="ltr"
                      className={`${inputClass} text-left`}
                    />
                  </div>
                  <div>
                    <span className={labelClass}>جمع این قلم</span>
                    <div className="flex h-[38px] items-center rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-800">
                      {lineTotal !== null ? formatToman(lineTotal) : "—"}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="order-shipping" className={labelClass}>
              هزینه ارسال (تومان)
            </label>
            <input
              id="order-shipping"
              value={shippingFee}
              onChange={(event) => setShippingFee(event.target.value)}
              inputMode="numeric"
              dir="ltr"
              className={`${inputClass} text-left`}
            />
          </div>
          <div>
            <label htmlFor="order-discount" className={labelClass}>
              تخفیف (تومان)
            </label>
            <input
              id="order-discount"
              value={discountAmount}
              onChange={(event) => setDiscountAmount(event.target.value)}
              inputMode="numeric"
              dir="ltr"
              className={`${inputClass} text-left`}
            />
          </div>
          {paymentStatus === "PARTIAL" ? (
            <div>
              <label htmlFor="order-paid" className={labelClass}>
                مبلغ پرداخت‌شده (تومان) *
              </label>
              <input
                id="order-paid"
                value={paidAmount}
                onChange={(event) => setPaidAmount(event.target.value)}
                inputMode="numeric"
                dir="ltr"
                className={`${inputClass} text-left`}
                placeholder="بیشتر از صفر و کمتر از مبلغ کل"
              />
            </div>
          ) : (
            <div>
              <span className={labelClass}>مبلغ پرداخت‌شده</span>
              <div className="flex h-[38px] items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-600">
                {paymentStatus === "PAID"
                  ? previewTotal !== null
                    ? formatToman(previewTotal)
                    : "—"
                  : "۰ تومان (پرداخت‌نشده)"}
              </div>
            </div>
          )}
        </section>

        <div>
          <label htmlFor="order-notes" className={labelClass}>
            یادداشت سفارش
          </label>
          <textarea
            id="order-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={2}
            className={inputClass}
            placeholder="توضیحات سفارش (اختیاری)"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600">جمع اقلام</span>
            <span className="font-medium text-slate-800">
              {!previewValid && items.length > 0 && previewSubtotal === 0n
                ? "—"
                : formatToman(previewSubtotal)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-slate-600">هزینه ارسال</span>
            <span className="font-medium text-slate-800">
              {shippingBig !== null ? formatToman(shippingBig) : "—"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <span className="text-slate-600">تخفیف</span>
            <span className="font-medium text-slate-800">
              {discountBig !== null ? formatToman(discountBig) : "—"}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
            <span>مبلغ کل سفارش</span>
            <span>
              {previewTotal !== null ? formatToman(previewTotal) : "—"}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600">
            <span>پرداخت‌شده</span>
            <span>
              {previewPaid !== null && paymentStatus === "PARTIAL" && !previewValid
                ? "—"
                : formatToman(previewPaid ?? 0n)}
            </span>
          </div>
          {!previewValid && items.length > 0 ? (
            <p className="mt-2 text-xs text-red-600">
              برای مشاهده برآورد دقیق، کالاها، تعداد و مقادیر ارسال/تخفیف را
              کامل و صحیح وارد کنید. تخفیف نمی‌تواند از جمع اقلام بیشتر باشد.
            </p>
          ) : null}
        </div>

        {error ? <ErrorBanner message={error} /> : null}

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={btnSecondary}>
            انصراف
          </button>
          <button
            type="submit"
            disabled={
              isSubmitting ||
              optionsLoading ||
              (customerMode === "existing" && customers.length === 0) ||
              (!optionsLoading && allVariants.length === 0)
            }
            className={btnPrimary}
          >
            {isSubmitting ? "در حال ثبت سفارش..." : "ثبت سفارش"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
