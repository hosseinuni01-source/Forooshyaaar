"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import Modal from "@/components/Modal";
import {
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
  generateWebhookEventId,
  webhookSourceLabels,
  type CatalogProduct,
  type WebhookConfig,
  type WebhookEvent,
} from "@/components/orders/order-types";

type WebhookSource = "INSTAGRAM" | "WHATSAPP" | "TELEGRAM" | "WEB";
type WebhookPaymentStatus = "UNPAID" | "PARTIAL" | "PAID";

const sourceOptions: WebhookSource[] = [
  "WEB",
  "INSTAGRAM",
  "WHATSAPP",
  "TELEGRAM",
];

const eventStatusMeta: Record<string, { label: string; className: string }> = {
  PROCESSED: { label: "پردازش‌شده", className: "bg-emerald-50 text-emerald-700" },
  FAILED: { label: "ناموفق", className: "bg-red-50 text-red-700" },
  PROCESSING: { label: "در حال پردازش", className: "bg-amber-50 text-amber-700" },
  PENDING: { label: "در انتظار", className: "bg-slate-100 text-slate-600" },
};

export default function WebhookSimulatorModal({
  onClose,
  onOrdersChanged,
}: {
  onClose: () => void;
  onOrdersChanged: () => void;
}) {
  const [config, setConfig] = useState<WebhookConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  const [configError, setConfigError] = useState<string | null>(null);
  const [configTick, setConfigTick] = useState(0);
  const [catalog, setCatalog] = useState<CatalogProduct[]>([]);

  const [events, setEvents] = useState<WebhookEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const eventsRequestRef = useRef(0);

  const [isRotating, setIsRotating] = useState(false);
  const [rotateError, setRotateError] = useState<string | null>(null);
  const [rawToken, setRawToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [source, setSource] = useState<WebhookSource>("WEB");
  const [externalEventId, setExternalEventId] = useState(() =>
    generateWebhookEventId(),
  );
  const [sku, setSku] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [customerName, setCustomerName] = useState("مشتری وب‌سایت");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [shippingFee, setShippingFee] = useState("0");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [paymentStatus, setPaymentStatus] =
    useState<WebhookPaymentStatus>("UNPAID");
  const [paidAmount, setPaidAmount] = useState("");
  const [notes, setNotes] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [lastPayload, setLastPayload] = useState<Record<string, unknown> | null>(
    null,
  );
  const [lastResponse, setLastResponse] = useState<unknown>(null);
  const [lastStatus, setLastStatus] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetch("/api/integrations/webhook/config", { cache: "no-store" }).then(
        async (response) => ({
          response,
          data: (await response.json().catch(() => null)) as
            | (Partial<WebhookConfig> & { error?: string })
            | null,
        }),
      ),
      fetch("/api/products", { cache: "no-store" }).then(async (response) => ({
        response,
        data: (await response.json().catch(() => null)) as {
          products?: CatalogProduct[];
        } | null,
      })),
    ])
      .then(([configResult, productsResult]) => {
        if (cancelled) return;

        if (!configResult.response.ok) {
          setConfigError(
            configResult.data?.error ??
              "دریافت تنظیمات وب‌هوک با خطا مواجه شد.",
          );
          setConfigLoading(false);
        } else {
          const data = configResult.data;
          if (data && typeof data.endpointPath === "string") {
            setConfig({
              hasToken: Boolean(data.hasToken),
              webhookTokenPrefix: data.webhookTokenPrefix ?? null,
              endpointPath: data.endpointPath,
              inventorySyncPath:
                data.inventorySyncPath ?? "/api/integrations/inventory",
            });
          }
          setConfigError(null);
          setConfigLoading(false);
        }

        if (productsResult.response.ok && productsResult.data?.products) {
          const products = productsResult.data.products;
          setCatalog(products);
          const firstVariant = products.flatMap(
            (product) => product.variants,
          )[0];
          if (firstVariant) {
            setSku((current) => current || firstVariant.sku);
          }
        }
      })
      .catch(() => {
        if (cancelled) return;
        setConfigError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
        setConfigLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [configTick]);

  useEffect(() => {
    let cancelled = false;
    const requestId = ++eventsRequestRef.current;

    fetch("/api/integrations/webhook/events", { cache: "no-store" })
      .then(async (response) => ({
        response,
        data: (await response.json().catch(() => null)) as {
          events?: WebhookEvent[];
          error?: string;
        } | null,
      }))
      .then(({ response, data }) => {
        if (cancelled || requestId !== eventsRequestRef.current) return;
        if (!response.ok) {
          setEventsError(data?.error ?? "دریافت رویدادهای وب‌هوک با خطا مواجه شد.");
          setEventsLoading(false);
          return;
        }
        setEventsError(null);
        setEvents(data?.events ?? []);
        setEventsLoading(false);
      })
      .catch(() => {
        if (cancelled || requestId !== eventsRequestRef.current) return;
        setEventsError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
        setEventsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function refreshEvents() {
    const requestId = ++eventsRequestRef.current;
    setEventsLoading(true);
    setEventsError(null);

    try {
      const response = await fetch("/api/integrations/webhook/events", {
        cache: "no-store",
      });
      const data = (await response.json().catch(() => null)) as {
        events?: WebhookEvent[];
        error?: string;
      } | null;

      if (requestId !== eventsRequestRef.current) return;

      if (!response.ok) {
        setEventsError(data?.error ?? "دریافت رویدادهای وب‌هوک با خطا مواجه شد.");
        return;
      }

      setEvents(data?.events ?? []);
    } catch {
      if (requestId === eventsRequestRef.current) {
        setEventsError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
      }
    } finally {
      if (requestId === eventsRequestRef.current) setEventsLoading(false);
    }
  }

  const allVariants = catalog.flatMap((product) =>
    product.variants.map((variant) => ({
      ...variant,
      productName: product.name,
      unit: product.unit,
    })),
  );
  const selectedVariant = allVariants.find((variant) => variant.sku === sku);

  async function handleRotateToken() {
    setRotateError(null);
    setIsRotating(true);

    try {
      const response = await fetch("/api/integrations/webhook/rotate-token", {
        method: "POST",
      });
      const data = (await response.json().catch(() => null)) as {
        webhookToken?: string;
        webhookTokenPrefix?: string;
        endpointPath?: string;
        inventorySyncPath?: string;
        error?: string;
      } | null;

      if (!response.ok || !data?.webhookToken) {
        setRotateError(data?.error ?? "ساخت توکن وب‌هوک با خطا مواجه شد.");
        return;
      }

      const token = data.webhookToken;
      setRawToken(token);
      setCopied(false);
      setConfig((current) => ({
        hasToken: true,
        webhookTokenPrefix:
          data.webhookTokenPrefix ?? token.slice(0, 10),
        endpointPath:
          data.endpointPath ??
          current?.endpointPath ??
          "/api/integrations/webhook",
        inventorySyncPath:
          data.inventorySyncPath ??
          current?.inventorySyncPath ??
          "/api/integrations/inventory",
      }));
    } catch {
      setRotateError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsRotating(false);
    }
  }

  async function handleCopyToken() {
    if (!rawToken) return;
    try {
      await navigator.clipboard.writeText(rawToken);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function buildPayload(eventId: string): Record<string, unknown> | null {
    const quantityNumber = Number(quantity);

    if (!sku) {
      setSubmitError("کالای مورد نظر را انتخاب کنید.");
      return null;
    }

    if (
      quantity.trim() === "" ||
      !Number.isInteger(quantityNumber) ||
      quantityNumber < 1
    ) {
      setSubmitError("تعداد باید عدد صحیح مثبت باشد.");
      return null;
    }

    if (customerName.trim().length < 2) {
      setSubmitError("نام مشتری باید حداقل ۲ نویسه باشد.");
      return null;
    }

    if (!eventId.trim()) {
      setSubmitError("شناسه رویداد خارجی الزامی است.");
      return null;
    }

    const payload: Record<string, unknown> = {
      source,
      externalEventId: eventId.trim(),
      customer: {
        fullName: customerName,
        phone: customerPhone.trim() ? customerPhone : null,
        address: customerAddress.trim() ? customerAddress : null,
      },
      items: [{ sku, quantity: quantityNumber }],
      shippingFee: shippingFee.trim() === "" ? "0" : shippingFee.trim(),
      discountAmount:
        discountAmount.trim() === "" ? "0" : discountAmount.trim(),
      paymentStatus,
      notes: notes.trim() ? notes : null,
    };

    if (paymentStatus === "PARTIAL") {
      payload.paidAmount = paidAmount.trim() === "" ? "0" : paidAmount.trim();
    }

    return payload;
  }

  async function sendPayload(payload: Record<string, unknown>) {
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch("/api/integrations/webhook/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json().catch(() => null)) as unknown;

      setLastStatus(response.status);
      setLastResponse(data);
      setLastPayload(payload);

      if (response.status === 201) {
        onOrdersChanged();
      }

      await refreshEvents();

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof (data as { error?: unknown }).error === "string"
            ? (data as { error: string }).error
            : "پردازش سفارش وب‌هوک با خطا مواجه شد.";
        setSubmitError(message);
      }
    } catch {
      setSubmitError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleSimulate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const eventId = externalEventId.trim() || generateWebhookEventId();
    if (!externalEventId.trim()) {
      setExternalEventId(eventId);
    }
    const payload = buildPayload(eventId);
    if (!payload) return;
    void sendPayload(payload);
  }

  function handleReplay() {
    if (!lastPayload) return;
    setExternalEventId(String(lastPayload.externalEventId ?? ""));
    void sendPayload(lastPayload);
  }

  const lastResponseObject =
    typeof lastResponse === "object" && lastResponse !== null
      ? (lastResponse as Record<string, unknown>)
      : null;
  const wasDuplicate = lastResponseObject?.duplicate === true;

  return (
    <Modal
      title="شبیه‌ساز وب‌هوک و همگام‌سازی موجودی"
      subtitle="ثبت سفارش از فروشگاه بیرونی یا شبکه‌های اجتماعی با محاسبه اتمیک موجودی، کنترل سهمیه ماهانه و محافظت Idempotency."
      onClose={onClose}
      size="xl"
    >
      <div className="space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          {configLoading ? (
            <p className="flex items-center gap-2 text-xs text-slate-500">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />
              در حال بارگذاری تنظیمات وب‌هوک...
            </p>
          ) : configError ? (
            <div className="space-y-2">
              <ErrorBanner message={configError} />
              <button
                type="button"
                onClick={() => {
                  setConfigLoading(true);
                  setConfigError(null);
                  setConfigTick((tick) => tick + 1);
                }}
                className={btnSecondary}
              >
                تلاش دوباره
              </button>
            </div>
          ) : config ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-slate-900 px-2.5 py-1 font-medium text-white">
                    مسیر وب‌هوک:{" "}
                    <span className="font-mono" dir="ltr">
                      POST {config.endpointPath}
                    </span>
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-1 font-medium text-slate-600 ring-1 ring-slate-200">
                    همگام‌سازی موجودی:{" "}
                    <span className="font-mono" dir="ltr">
                      GET {config.inventorySyncPath}
                    </span>
                  </span>
                  <span className="rounded-full bg-white px-2.5 py-1 text-slate-600 ring-1 ring-slate-200">
                    {config.hasToken
                      ? `توکن فعال: ${config.webhookTokenPrefix ?? "—"}...`
                      : "هنوز توکن وب‌هوک ساخته نشده است"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleRotateToken()}
                  disabled={isRotating}
                  className={btnSecondary}
                >
                  {isRotating
                    ? "در حال ساخت توکن..."
                    : config.hasToken
                      ? "چرخش توکن وب‌هوک"
                      : "ساخت توکن وب‌هوک"}
                </button>
              </div>

              {rotateError ? <ErrorBanner message={rotateError} /> : null}

              {rawToken ? (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-amber-900">
                      توکن جدید وب‌هوک (فقط همین یک بار نمایش داده می‌شود)
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleCopyToken()}
                      className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-medium text-amber-900 transition hover:bg-amber-100"
                    >
                      {copied ? "کپی شد ✓" : "کپی توکن"}
                    </button>
                  </div>
                  <p
                    className="mt-2 break-all rounded-lg bg-white px-3 py-2 font-mono text-xs text-slate-800 ring-1 ring-amber-200"
                    dir="ltr"
                  >
                    {rawToken}
                  </p>
                  <p className="mt-2 text-[11px] leading-5 text-amber-800">
                    این توکن در مرورگر ذخیره نمی‌شود و پس از بستن این پنجره دیگر
                    قابل مشاهده نیست؛ در فروشگاه بیرونی خود آن را در هدر{" "}
                    <span className="font-mono" dir="ltr">
                      X-Webhook-Token
                    </span>{" "}
                    قرار دهید.
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
          <form className="space-y-4" onSubmit={handleSimulate} noValidate>
            <h3 className="text-sm font-bold text-slate-800">
              ارسال رویداد آزمایشی
            </h3>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="sim-source" className={labelClass}>
                  کانال / منبع *
                </label>
                <select
                  id="sim-source"
                  value={source}
                  onChange={(event) =>
                    setSource(event.target.value as WebhookSource)
                  }
                  className={inputClass}
                >
                  {sourceOptions.map((option) => (
                    <option key={option} value={option}>
                      {webhookSourceLabels[option]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="sim-event-id"
                    className="block text-sm font-medium text-slate-700"
                  >
                    شناسه رویداد خارجی *
                  </label>
                  <button
                    type="button"
                    onClick={() => setExternalEventId(generateWebhookEventId())}
                    className="text-[11px] font-medium text-slate-500 underline hover:text-slate-800"
                  >
                    شناسه جدید
                  </button>
                </div>
                <input
                  id="sim-event-id"
                  value={externalEventId}
                  onChange={(event) => setExternalEventId(event.target.value)}
                  dir="ltr"
                  className={`${inputClass} text-left font-mono text-xs`}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="sim-customer-name" className={labelClass}>
                  نام مشتری *
                </label>
                <input
                  id="sim-customer-name"
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="sim-customer-phone" className={labelClass}>
                  شماره تلفن مشتری
                </label>
                <input
                  id="sim-customer-phone"
                  value={customerPhone}
                  onChange={(event) => setCustomerPhone(event.target.value)}
                  dir="ltr"
                  className={`${inputClass} text-left`}
                  placeholder="09120000000"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="sim-customer-address" className={labelClass}>
                  آدرس مشتری
                </label>
                <input
                  id="sim-customer-address"
                  value={customerAddress}
                  onChange={(event) => setCustomerAddress(event.target.value)}
                  className={inputClass}
                  placeholder="اختیاری"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[2fr_0.7fr]">
              <div>
                <label htmlFor="sim-sku" className={labelClass}>
                  کالا (SKU) *
                </label>
                <select
                  id="sim-sku"
                  value={sku}
                  onChange={(event) => setSku(event.target.value)}
                  className={inputClass}
                >
                  <option value="">انتخاب کالا</option>
                  {allVariants.map((variant) => (
                    <option key={variant.id} value={variant.sku}>
                      {variant.productName} — {variant.title} ({variant.sku})
                    </option>
                  ))}
                </select>
                {selectedVariant ? (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    موجودی فعلی: {formatFaNumber(selectedVariant.stock)}{" "}
                    {selectedVariant.unit} — قیمت فروش:{" "}
                    {formatToman(selectedVariant.salePrice)}
                  </p>
                ) : null}
              </div>
              <div>
                <label htmlFor="sim-quantity" className={labelClass}>
                  تعداد *
                </label>
                <input
                  id="sim-quantity"
                  type="number"
                  min={1}
                  step={1}
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  dir="ltr"
                  className={`${inputClass} text-left`}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="sim-shipping" className={labelClass}>
                  هزینه ارسال (تومان)
                </label>
                <input
                  id="sim-shipping"
                  value={shippingFee}
                  onChange={(event) => setShippingFee(event.target.value)}
                  inputMode="numeric"
                  dir="ltr"
                  className={`${inputClass} text-left`}
                />
              </div>
              <div>
                <label htmlFor="sim-discount" className={labelClass}>
                  تخفیف (تومان)
                </label>
                <input
                  id="sim-discount"
                  value={discountAmount}
                  onChange={(event) => setDiscountAmount(event.target.value)}
                  inputMode="numeric"
                  dir="ltr"
                  className={`${inputClass} text-left`}
                />
              </div>
              <div>
                <label htmlFor="sim-payment-status" className={labelClass}>
                  وضعیت پرداخت
                </label>
                <select
                  id="sim-payment-status"
                  value={paymentStatus}
                  onChange={(event) => {
                    const next = event.target.value as WebhookPaymentStatus;
                    setPaymentStatus(next);
                    if (next === "PARTIAL" && !paidAmount) {
                      setPaidAmount("");
                    }
                  }}
                  className={inputClass}
                >
                  <option value="UNPAID">پرداخت‌نشده</option>
                  <option value="PARTIAL">پرداخت جزئی</option>
                  <option value="PAID">پرداخت کامل</option>
                </select>
              </div>
              {paymentStatus === "PARTIAL" ? (
                <div className="sm:col-span-3">
                  <label htmlFor="sim-paid" className={labelClass}>
                    مبلغ پرداخت‌شده (تومان) *
                  </label>
                  <input
                    id="sim-paid"
                    value={paidAmount}
                    onChange={(event) => setPaidAmount(event.target.value)}
                    inputMode="numeric"
                    dir="ltr"
                    className={`${inputClass} text-left`}
                    placeholder="بیشتر از صفر و کمتر از مبلغ کل"
                  />
                </div>
              ) : null}
            </div>

            <div>
              <label htmlFor="sim-notes" className={labelClass}>
                یادداشت
              </label>
              <textarea
                id="sim-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={2}
                className={inputClass}
                placeholder="توضیحات رویداد وب‌هوک (اختیاری)"
              />
            </div>

            {submitError ? <ErrorBanner message={submitError} /> : null}

            {!configLoading && allVariants.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 px-4 py-3 text-xs leading-6 text-slate-500">
                هنوز واریانتی در فروشگاه ثبت نشده است؛ برای شبیه‌سازی ابتدا از
                بخش «محصولات و موجودی» کالا ایجاد کنید.
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
              <button
                type="submit"
                disabled={
                  isSubmitting || configLoading || allVariants.length === 0
                }
                className={btnPrimary}
              >
                {isSubmitting ? "در حال ارسال..." : "ارسال وب‌هوک (POST)"}
              </button>
              <button
                type="button"
                onClick={handleReplay}
                disabled={!lastPayload || isSubmitting}
                className={btnSecondary}
                title={
                  lastPayload
                    ? `ارسال مجدد ${String(lastPayload.externalEventId)}`
                    : "پس از نخستین ارسال فعال می‌شود"
                }
              >
                ارسال مجدد آخرین رویداد (Idempotency)
              </button>
            </div>
            {lastPayload ? (
              <p className="text-[11px] leading-5 text-slate-500">
                آخرین رویداد ارسال‌شده:{" "}
                <span className="font-mono" dir="ltr">
                  {String(lastPayload.externalEventId)}
                </span>{" "}
                — ارسال مجدد همان شناسه باید بدون ایجاد سفارش دوم پاسخ{" "}
                <span className="font-mono" dir="ltr">
                  200
                </span>{" "}
                و{" "}
                <span className="font-mono" dir="ltr">
                  duplicate: true
                </span>{" "}
                بدهد.
              </p>
            ) : null}
          </form>

          <div className="space-y-5">
            <section>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-800">پاسخ سرور</h3>
                {lastStatus !== null ? (
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      lastStatus === 201
                        ? "bg-emerald-50 text-emerald-700"
                        : lastStatus === 200
                          ? "bg-sky-50 text-sky-700"
                          : "bg-red-50 text-red-700"
                    }`}
                    dir="ltr"
                  >
                    HTTP {lastStatus}
                  </span>
                ) : null}
              </div>

              {lastResponse !== null ? (
                <div className="space-y-2">
                  {wasDuplicate ? (
                    <p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs leading-5 text-sky-800">
                      این رویداد قبلاً پردازش شده است؛ پاسخ تکراری (Idempotent)
                      برگشت و سفارش یا کسر موجودی جدیدی ثبت نشد.
                    </p>
                  ) : lastStatus === 201 ? (
                    <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs leading-5 text-emerald-800">
                      سفارش جدید ثبت شد، موجودی کالا کسر و رویداد با وضعیت
                      PROCESSED ذخیره شد.
                    </p>
                  ) : null}
                  <pre
                    dir="ltr"
                    className="max-h-72 overflow-auto rounded-xl bg-slate-900 p-3 text-left font-mono text-[11px] leading-5 text-slate-100"
                  >
                    {JSON.stringify(lastResponse, null, 2)}
                  </pre>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-xs text-slate-500">
                  هنوز درخواستی ارسال نشده است. فرم را تکمیل کنید و دکمه «ارسال
                  وب‌هوک» را بزنید.
                </div>
              )}
            </section>

            <section>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-800">
                  آخرین رویدادهای وب‌هوک
                </h3>
                <button
                  type="button"
                  onClick={() => void refreshEvents()}
                  disabled={eventsLoading}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  بروزرسانی
                </button>
              </div>

              {eventsError ? (
                <ErrorBanner message={eventsError} />
              ) : eventsLoading ? (
                <p className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-6 text-xs text-slate-500">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />
                  در حال بارگذاری رویدادها...
                </p>
              ) : events.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-xs text-slate-500">
                  هنوز رویداد وب‌هوکی ثبت نشده است.
                </p>
              ) : (
                <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                  {events.map((event) => {
                    const meta =
                      eventStatusMeta[event.status] ?? eventStatusMeta.PENDING;
                    return (
                      <div
                        key={event.id}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium text-slate-800">
                            {webhookSourceLabels[event.source] ?? event.source}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${meta.className}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <p
                          className="mt-1 break-all font-mono text-[11px] text-slate-500"
                          dir="ltr"
                        >
                          {event.externalEventId}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-400">
                          <span>{formatFaDate(event.createdAt)}</span>
                          {event.order ? (
                            <span dir="ltr">
                              {event.order.orderNumber} —{" "}
                              {formatToman(event.order.totalAmount)}
                            </span>
                          ) : null}
                        </div>
                        {event.errorMessage ? (
                          <p className="mt-1.5 rounded-lg bg-red-50 px-2 py-1 text-[11px] leading-5 text-red-700">
                            {event.errorMessage}
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </Modal>
  );
}
