"use client";

import { useEffect, useRef, useState } from "react";
import CancelOrderModal from "@/components/orders/CancelOrderModal";
import CreateOrderModal from "@/components/orders/CreateOrderModal";
import OrderDetailDrawer from "@/components/orders/OrderDetailDrawer";
import WebhookSimulatorModal from "@/components/orders/WebhookSimulatorModal";
import {
  channelLabels,
  channelOptions,
  fulfillmentMeta,
  paymentMeta,
  type CancellableOrder,
  type Order,
  type Quota,
  type ToastState,
} from "@/components/orders/order-types";
import {
  btnPrimary,
  btnSecondary,
  EmptyState,
  ErrorBanner,
  formatFaDate,
  formatFaNumber,
  inputClass,
  labelClass,
  LoadingState,
  PageHeader,
  Toast,
} from "@/components/ui";
import { formatToman } from "@/lib/domain/money";

const paymentFilterOptions = ["UNPAID", "PARTIAL", "PAID", "REFUNDED"] as const;

const fulfillmentFilterOptions = [
  { value: "NEW", label: "جدید" },
  { value: "PREPARING", label: "در حال آماده‌سازی" },
  { value: "SHIPPED", label: "ارسال‌شده" },
  { value: "DELIVERED", label: "تحویل‌شده" },
  { value: "CANCELLED", label: "لغوشده" },
] as const;

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [channel, setChannel] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [fulfillmentStatus, setFulfillmentStatus] = useState("");
  const [refreshTick, setRefreshTick] = useState(0);
  const requestIdRef = useRef(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [detailOrder, setDetailOrder] = useState<Order | null>(null);
  const [cancelTarget, setCancelTarget] = useState<CancellableOrder | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const params = new URLSearchParams();
  if (debouncedSearch) params.set("search", debouncedSearch);
  if (channel) params.set("channel", channel);
  if (paymentStatus) params.set("paymentStatus", paymentStatus);
  if (fulfillmentStatus) params.set("fulfillmentStatus", fulfillmentStatus);
  const query = params.toString();

  useEffect(() => {
    const requestId = ++requestIdRef.current;

    fetch(`/api/orders${query ? `?${query}` : ""}`, { cache: "no-store" })
      .then(async (response) => ({
        response,
        data: (await response.json().catch(() => null)) as {
          orders?: Order[];
          quota?: Quota;
          error?: string;
        } | null,
      }))
      .then(({ response, data }) => {
        if (requestId !== requestIdRef.current) return;

        if (!response.ok) {
          setError(data?.error ?? "دریافت فهرست سفارش‌ها با خطا مواجه شد.");
          setLoading(false);
          return;
        }

        setError(null);
        setOrders(data?.orders ?? []);
        if (data?.quota) setQuota(data.quota);
        setLoading(false);
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
        setLoading(false);
      });
  }, [query, refreshTick]);

  const hasFilters = Boolean(
    search.trim() || channel || paymentStatus || fulfillmentStatus,
  );

  function reloadOrders() {
    setLoading(true);
    setRefreshTick((tick) => tick + 1);
  }

  function clearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setChannel("");
    setPaymentStatus("");
    setFulfillmentStatus("");
    reloadOrders();
  }

  function handleCreated(message: string) {
    setCreateOpen(false);
    setToast({ message, tone: "success" });
    reloadOrders();
  }

  function handleUpdated(message: string) {
    setToast({ message, tone: "success" });
    reloadOrders();
  }

  function handleCancelled(message: string) {
    setCancelTarget(null);
    setToast({ message, tone: "success" });
    reloadOrders();
  }

  const quotaLimit = quota?.limit ?? null;
  const quotaUsed = quota?.used ?? 0;
  const quotaPercent =
    quotaLimit && quotaLimit > 0
      ? Math.min(100, Math.round((quotaUsed / quotaLimit) * 100))
      : 0;
  const quotaReached =
    quotaLimit !== null && quota !== null && quotaUsed >= quotaLimit;

  return (
    <div>
      <PageHeader
        title="سفارش‌ها"
        description="ثبت سفارش چندقلمی با کسر اتمیک موجودی، پیگیری وضعیت پرداخت و انجام، لغو با بازگشت موجودی و اتصال وب‌هوک فروشگاه‌های بیرونی."
        actions={
          <>
            <button
              type="button"
              onClick={() => setSimulatorOpen(true)}
              className={btnSecondary}
            >
              شبیه‌ساز وب‌هوک
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className={btnPrimary}
            >
              + ثبت سفارش
            </button>
          </>
        }
      />

      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-800">
              سهمیه سفارش‌های ماهانه
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              سفارش‌های این ماه / سقف پلن:{" "}
              <span className="font-semibold text-slate-800">
                {formatFaNumber(quotaUsed)} /{" "}
                {quotaLimit === null
                  ? quota?.planTier === "PRO"
                    ? "نامحدود (پلن حرفه‌ای)"
                    : "—"
                  : formatFaNumber(quotaLimit)}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`rounded-full px-2.5 py-1 font-medium ${
                quota?.planTier === "PRO"
                  ? "bg-indigo-50 text-indigo-700"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              پلن فعلی: {quota?.planTier === "PRO" ? "حرفه‌ای (PRO)" : "رایگان (FREE)"}
            </span>
            {quota && quotaLimit !== null ? (
              <span
                className={`rounded-full px-2.5 py-1 font-medium ${
                  quotaReached
                    ? "bg-red-50 text-red-700"
                    : "bg-emerald-50 text-emerald-700"
                }`}
              >
                باقی‌مانده:{" "}
                {formatFaNumber(Math.max(0, quota.remaining ?? 0))} سفارش
              </span>
            ) : null}
          </div>
        </div>

        {quotaLimit !== null ? (
          <div className="mt-3">
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={quotaLimit}
              aria-valuenow={Math.min(quotaUsed, quotaLimit)}
              aria-label="میزان استفاده از سهمیه ماهانه سفارش"
            >
              <div
                className={`h-full rounded-full transition-all ${
                  quotaReached ? "bg-red-500" : "bg-slate-900"
                }`}
                style={{ width: `${quotaPercent}%` }}
              />
            </div>
            <p className="mt-2 text-[11px] leading-5 text-slate-500">
              {quotaReached
                ? "سقف سفارش ماهانه پلن رایگان پر شده است. برای ثبت سفارش بیشتر، پلن فروشگاه را به حرفه‌ای (PRO) ارتقا دهید؛ سفارش‌های لغوشده در این شمارش محاسبه نمی‌شوند."
                : "در پلن رایگان تعداد سفارش‌های ثبت‌شده در هر ماه محدود است؛ سفارش‌های لغوشده در سهمیه ماه محاسبه نمی‌شوند."}
            </p>
          </div>
        ) : (
          <p className="mt-3 text-[11px] leading-5 text-slate-500">
            پلن حرفه‌ای محدودیتی برای تعداد سفارش‌های ماهانه ندارد.
          </p>
        )}
      </section>

      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_auto]">
          <div>
            <label htmlFor="orders-search" className={labelClass}>
              جستجو
            </label>
            <input
              id="orders-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="شماره سفارش، نام مشتری، تلفن یا یادداشت..."
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="orders-channel-filter" className={labelClass}>
              کانال فروش
            </label>
            <select
              id="orders-channel-filter"
              value={channel}
              onChange={(event) => setChannel(event.target.value)}
              className={inputClass}
            >
              <option value="">همه کانال‌ها</option>
              {channelOptions.map((option) => (
                <option key={option} value={option}>
                  {channelLabels[option]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="orders-payment-filter" className={labelClass}>
              وضعیت پرداخت
            </label>
            <select
              id="orders-payment-filter"
              value={paymentStatus}
              onChange={(event) => setPaymentStatus(event.target.value)}
              className={inputClass}
            >
              <option value="">همه وضعیت‌ها</option>
              {paymentFilterOptions.map((option) => (
                <option key={option} value={option}>
                  {paymentMeta[option]?.label ?? option}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="orders-fulfillment-filter" className={labelClass}>
              وضعیت انجام
            </label>
            <select
              id="orders-fulfillment-filter"
              value={fulfillmentStatus}
              onChange={(event) => setFulfillmentStatus(event.target.value)}
              className={inputClass}
            >
              <option value="">همه وضعیت‌ها</option>
              {fulfillmentFilterOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            {hasFilters ? (
              <button type="button" onClick={clearFilters} className={btnSecondary}>
                پاک کردن فیلترها
              </button>
            ) : (
              <button
                type="button"
                onClick={reloadOrders}
                disabled={loading}
                className={btnSecondary}
              >
                بروزرسانی
              </button>
            )}
          </div>
        </div>
      </section>

      {loading ? (
        <LoadingState label="در حال بارگذاری سفارش‌ها..." />
      ) : error ? (
        <div className="space-y-3">
          <ErrorBanner message={error} />
          <button type="button" onClick={reloadOrders} className={btnSecondary}>
            تلاش دوباره
          </button>
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon="🧾"
          title={hasFilters ? "سفارشی با این فیلترها یافت نشد" : "هنوز سفارشی ثبت نشده است"}
          description={
            hasFilters
              ? "فیلترها را تغییر دهید یا پاک کنید تا همه سفارش‌ها نمایش داده شوند."
              : "نخستین سفارش را به صورت چندقلمی ثبت کنید تا قیمت فروش و بهای تمام‌شده هر کالا به صورت اسنپ‌شات ذخیره شود و موجودی به صورت اتمیک کسر گردد."
          }
          action={
            hasFilters ? (
              <button type="button" onClick={clearFilters} className={btnSecondary}>
                پاک کردن فیلترها
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className={btnPrimary}
              >
                + ثبت سفارش
              </button>
            )
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-[960px] text-right text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">شماره سفارش</th>
                <th className="px-4 py-3 font-medium">مشتری</th>
                <th className="px-4 py-3 font-medium">کانال</th>
                <th className="px-4 py-3 font-medium">اقلام</th>
                <th className="px-4 py-3 font-medium">مبلغ کل</th>
                <th className="px-4 py-3 font-medium">پرداخت</th>
                <th className="px-4 py-3 font-medium">انجام</th>
                <th className="px-4 py-3 font-medium">تاریخ ثبت</th>
                <th className="px-4 py-3 font-medium">عملیات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.map((order) => {
                const payment = paymentMeta[order.paymentStatus];
                const fulfillment = fulfillmentMeta[order.fulfillmentStatus];
                const previewItems = order.itemsPreview ?? [];
                return (
                  <tr key={order.id} className="align-top hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setDetailOrder(order)}
                        className="font-mono text-xs font-semibold text-slate-900 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900"
                        dir="ltr"
                      >
                        {order.orderNumber}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">
                        {order.customer.fullName}
                      </p>
                      {order.customer.phone ? (
                        <p className="mt-0.5 text-xs text-slate-400" dir="ltr">
                          {order.customer.phone}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {channelLabels[order.channel] ?? order.channel}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs text-slate-700">
                        {formatFaNumber(
                          order.itemCount ??
                            order.items.reduce((sum, item) => sum + item.quantity, 0),
                        )}{" "}
                        عدد در{" "}
                        {formatFaNumber(
                          order.lineCount ?? order.items.length ?? previewItems.length,
                        )}{" "}
                        قلم
                      </p>
                      {previewItems.length > 0 ? (
                        <p className="mt-1 max-w-[220px] truncate text-[11px] text-slate-400">
                          {previewItems
                            .map((item) => `${item.productName} ×${item.quantity}`)
                            .join("، ")}
                        </p>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-800">
                      {formatToman(order.totalAmount)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium ${
                          payment?.className ?? "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {payment?.label ?? order.paymentStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium ${
                          fulfillment?.className ?? "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {fulfillment?.label ?? order.fulfillmentStatus}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                      {formatFaDate(order.createdAt)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDetailOrder(order)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                          جزئیات
                        </button>
                        {order.fulfillmentStatus !== "CANCELLED" ? (
                          <button
                            type="button"
                            onClick={() => {
                              setDetailOrder(null);
                              setCancelTarget(order);
                            }}
                            className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 transition hover:bg-red-50"
                          >
                            لغو سفارش
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {createOpen ? (
        <CreateOrderModal
          onClose={() => setCreateOpen(false)}
          onCreated={handleCreated}
        />
      ) : null}

      {simulatorOpen ? (
        <WebhookSimulatorModal
          onClose={() => setSimulatorOpen(false)}
          onOrdersChanged={reloadOrders}
        />
      ) : null}

      {detailOrder ? (
        <OrderDetailDrawer
          order={detailOrder}
          onClose={() => setDetailOrder(null)}
          onUpdated={handleUpdated}
          onRequestCancel={(target) => {
            setDetailOrder(null);
            setCancelTarget(target);
          }}
        />
      ) : null}

      {cancelTarget ? (
        <CancelOrderModal
          order={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onCancelled={handleCancelled}
        />
      ) : null}

      {toast ? (
        <Toast
          message={toast.message}
          tone={toast.tone}
          onClose={() => setToast(null)}
        />
      ) : null}
    </div>
  );
}
