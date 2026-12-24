"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import {
  btnDanger,
  btnGhost,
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

type Customer = {
  id: string;
  fullName: string;
  phone: string | null;
  address: string | null;
  notes: string | null;
  createdAt: string;
  orderCount: number;
  totalSpent: string;
  lastOrderAt: string | null;
};

type CustomerOrderItem = {
  id: string;
  quantity: number;
  lineTotal: string;
  variant: {
    id: string;
    sku: string;
    title: string;
    product: { id: string; name: string };
  };
};

type CustomerOrder = {
  id: string;
  orderNumber: string;
  channel: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  totalAmount: string;
  paidAmount: string;
  shippingFee: string;
  discountAmount: string;
  notes: string | null;
  createdAt: string;
  items: CustomerOrderItem[];
};

type ToastState = { message: string; tone: "success" | "error" };

const channelLabels: Record<string, string> = {
  INSTAGRAM: "اینستاگرام",
  WHATSAPP: "واتساپ",
  TELEGRAM: "تلگرام",
  WEB: "وب‌سایت",
  MANUAL: "دستی",
};

const paymentLabels: Record<string, { label: string; className: string }> = {
  UNPAID: { label: "پرداخت‌نشده", className: "bg-red-50 text-red-700" },
  PARTIAL: { label: "پرداخت جزئی", className: "bg-amber-50 text-amber-700" },
  PAID: { label: "پرداخت‌شده", className: "bg-emerald-50 text-emerald-700" },
  REFUNDED: { label: "بازگشت وجه", className: "bg-slate-100 text-slate-600" },
};

const fulfillmentLabels: Record<string, { label: string; className: string }> = {
  NEW: { label: "جدید", className: "bg-sky-50 text-sky-700" },
  PREPARING: { label: "در حال آماده‌سازی", className: "bg-amber-50 text-amber-700" },
  SHIPPED: { label: "ارسال‌شده", className: "bg-indigo-50 text-indigo-700" },
  DELIVERED: { label: "تحویل‌شده", className: "bg-emerald-50 text-emerald-700" },
  CANCELLED: { label: "لغوشده", className: "bg-red-50 text-red-700" },
};

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [formModal, setFormModal] = useState<
    { mode: "create" } | { mode: "edit"; customer: Customer } | null
  >(null);
  const [deleteModal, setDeleteModal] = useState<{ customer: Customer } | null>(null);
  const [detailModal, setDetailModal] = useState<{ customer: Customer } | null>(null);

  const requestIdRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const refreshCustomers = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);

    try {
      const response = await fetch(`/api/customers?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await response.json().catch(() => null)) as {
        customers?: Customer[];
        error?: string;
      } | null;

      if (requestId !== requestIdRef.current) return;

      if (!response.ok) {
        setError(data?.error ?? "دریافت فهرست مشتریان با خطا مواجه شد.");
        return;
      }

      setCustomers(data?.customers ?? []);
    } catch {
      if (requestId !== requestIdRef.current) return;
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);

    fetch(`/api/customers?${params.toString()}`, { cache: "no-store" })
      .then(async (response) => ({
        response,
        data: (await response.json().catch(() => null)) as {
          customers?: Customer[];
          error?: string;
        } | null,
      }))
      .then(({ response, data }) => {
        if (requestId !== requestIdRef.current) return;

        if (!response.ok) {
          setError(data?.error ?? "دریافت فهرست مشتریان با خطا مواجه شد.");
          setLoading(false);
          return;
        }

        setError(null);
        setCustomers(data?.customers ?? []);
        setLoading(false);
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
        setLoading(false);
      });
  }, [debouncedSearch]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const hasSearch = search.trim().length > 0;

  return (
    <div>
      <PageHeader
        title="مشتریان"
        description="مدیریت اطلاعات مشتریان فروشگاه به همراه تعداد سفارش، مجموع خرید و سابقه خرید."
        actions={
          <button
            type="button"
            onClick={() => setFormModal({ mode: "create" })}
            className={btnPrimary}
          >
            + مشتری جدید
          </button>
        }
      />

      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <label htmlFor="customer-search" className={labelClass}>
          جستجوی مشتری
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="customer-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="نام، شماره تلفن یا آدرس..."
            className={`${inputClass} max-w-xl flex-1`}
          />
          {hasSearch ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              className={btnSecondary}
            >
              پاک کردن
            </button>
          ) : null}
        </div>
      </section>

      {error ? (
        <div className="space-y-3">
          <ErrorBanner message={error} />
          <button
            type="button"
            onClick={() => void refreshCustomers()}
            className={btnSecondary}
          >
            تلاش دوباره
          </button>
        </div>
      ) : loading ? (
        <LoadingState label="در حال بارگذاری مشتریان..." />
      ) : customers.length === 0 ? (
        <EmptyState
          icon="👥"
          title={hasSearch ? "مشتری‌ای با این عبارت پیدا نشد" : "هنوز مشتری ثبت نشده است"}
          description={
            hasSearch
              ? "عبارت جستجو را تغییر دهید."
              : "اطلاعات مشتریان خود را ثبت کنید تا سابقه خرید آن‌ها در این بخش نمایش داده شود."
          }
          action={
            hasSearch ? (
              <button
                type="button"
                onClick={() => setSearch("")}
                className={btnSecondary}
              >
                پاک کردن جستجو
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setFormModal({ mode: "create" })}
                className={btnPrimary}
              >
                + مشتری جدید
              </button>
            )
          }
        />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-right text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">مشتری</th>
                  <th className="px-4 py-3 font-medium">اطلاعات تماس</th>
                  <th className="px-4 py-3 font-medium">تعداد سفارش</th>
                  <th className="px-4 py-3 font-medium">مجموع خرید</th>
                  <th className="px-4 py-3 font-medium">آخرین خرید</th>
                  <th className="px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((customer) => (
                  <tr key={customer.id} className="align-top hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">
                        {customer.fullName}
                      </p>
                      {customer.notes ? (
                        <p className="mt-1 max-w-[220px] text-xs leading-5 text-slate-400">
                          {customer.notes}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-slate-700" dir="ltr">
                        {customer.phone || "—"}
                      </p>
                      {customer.address ? (
                        <p className="mt-1 max-w-[240px] text-xs leading-5 text-slate-400">
                          {customer.address}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-semibold text-slate-800">
                      {formatFaNumber(customer.orderCount)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-medium text-slate-800">
                      {formatToman(customer.totalSpent)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500">
                      {customer.lastOrderAt ? formatFaDate(customer.lastOrderAt) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailModal({ customer })}
                          className={btnGhost}
                        >
                          سابقه خرید
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setFormModal({ mode: "edit", customer })
                          }
                          className={btnGhost}
                        >
                          ویرایش
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteModal({ customer })}
                          className="inline-flex items-center justify-center rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
                        >
                          حذف
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {formModal ? (
        <CustomerFormModal
          key={
            formModal.mode === "edit"
              ? `edit-${formModal.customer.id}`
              : "create"
          }
          customer={formModal.mode === "edit" ? formModal.customer : undefined}
          onClose={() => setFormModal(null)}
          onSaved={async (message) => {
            setFormModal(null);
            setToast({ message, tone: "success" });
            await refreshCustomers();
          }}
        />
      ) : null}

      {deleteModal ? (
        <DeleteCustomerModal
          customer={deleteModal.customer}
          onClose={() => setDeleteModal(null)}
          onDeleted={async (message) => {
            setDeleteModal(null);
            setToast({ message, tone: "success" });
            await refreshCustomers();
          }}
        />
      ) : null}

      {detailModal ? (
        <CustomerDetailDrawer
          customer={detailModal.customer}
          onClose={() => setDetailModal(null)}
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

function CustomerFormModal({
  customer,
  onClose,
  onSaved,
}: {
  customer?: Customer;
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}) {
  const isEdit = Boolean(customer);
  const [fullName, setFullName] = useState(customer?.fullName ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [address, setAddress] = useState(customer?.address ?? "");
  const [notes, setNotes] = useState(customer?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(
        isEdit ? `/api/customers/${customer?.id}` : "/api/customers",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName,
            phone: phone.trim() ? phone : null,
            address: address.trim() ? address : null,
            notes: notes.trim() ? notes : null,
          }),
        },
      );

      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "ذخیره اطلاعات مشتری با خطا مواجه شد.");
        return;
      }

      await onSaved(
        isEdit ? "اطلاعات مشتری به‌روزرسانی شد." : "مشتری جدید ثبت شد.",
      );
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      title={isEdit ? "ویرایش مشتری" : "ثبت مشتری جدید"}
      onClose={onClose}
      size="md"
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="customer-fullname" className={labelClass}>
            نام و نام خانوادگی *
          </label>
          <input
            id="customer-fullname"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            required
            className={inputClass}
            placeholder="مثلاً مریم احمدی"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="customer-phone" className={labelClass}>
              شماره تلفن
            </label>
            <input
              id="customer-phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              dir="ltr"
              className={`${inputClass} text-left`}
              placeholder="09120000000"
            />
          </div>
          <div>
            <label htmlFor="customer-address" className={labelClass}>
              آدرس
            </label>
            <input
              id="customer-address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              className={inputClass}
              placeholder="شهر، خیابان، پلاک"
            />
          </div>
        </div>

        <div>
          <label htmlFor="customer-notes" className={labelClass}>
            یادداشت
          </label>
          <textarea
            id="customer-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            className={inputClass}
            placeholder="توضیحات یا ترجیحات مشتری (اختیاری)"
          />
        </div>

        {error ? <ErrorBanner message={error} /> : null}

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={btnSecondary}>
            انصراف
          </button>
          <button type="submit" disabled={isSubmitting} className={btnPrimary}>
            {isSubmitting
              ? "در حال ذخیره..."
              : isEdit
                ? "ذخیره تغییرات"
                : "ثبت مشتری"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteCustomerModal({
  customer,
  onClose,
  onDeleted,
}: {
  customer: Customer;
  onClose: () => void;
  onDeleted: (message: string) => void | Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleDelete() {
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/customers/${customer.id}`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        message?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "حذف مشتری با خطا مواجه شد.");
        return;
      }

      await onDeleted(data?.message ?? "مشتری با موفقیت حذف شد.");
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal title="حذف مشتری" onClose={onClose} size="sm">
      <div className="space-y-4">
        <p className="text-sm leading-7 text-slate-600">
          آیا از حذف مشتری «
          <span className="font-semibold text-slate-900">{customer.fullName}</span>»
          مطمئن هستید؟
        </p>
        {customer.orderCount > 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
            این مشتری {formatFaNumber(customer.orderCount)} سفارش ثبت‌شده دارد؛
            مشتریانی که سابقه سفارش دارند قابل حذف نیستند.
          </div>
        ) : null}

        {error ? <ErrorBanner message={error} /> : null}

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={btnSecondary}>
            انصراف
          </button>
          <button
            type="button"
            onClick={() => void handleDelete()}
            disabled={isSubmitting}
            className={btnDanger}
          >
            {isSubmitting ? "در حال حذف..." : "تأیید و حذف"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function CustomerDetailDrawer({
  customer,
  onClose,
}: {
  customer: Customer;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<Customer | null>(null);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/customers/${customer.id}`, {
          cache: "no-store",
        });
        const data = (await response.json().catch(() => null)) as {
          customer?: Customer;
          orders?: CustomerOrder[];
          error?: string;
        } | null;

        if (cancelled) return;

        if (!response.ok) {
          setError(data?.error ?? "دریافت سابقه خرید با خطا مواجه شد.");
          return;
        }

        setDetail(data?.customer ?? customer);
        setOrders(data?.orders ?? []);
      } catch {
        if (!cancelled) {
          setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [customer]);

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

  const info = detail ?? customer;

  return (
    <div
      className="fixed inset-0 z-[70] flex justify-start bg-slate-900/45 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="سابقه خرید مشتری"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl" dir="rtl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              پرونده مشتری: {info.fullName}
            </h2>
            <p className="mt-1 text-xs text-slate-500" dir="ltr">
              {info.phone || "بدون شماره تلفن"}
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
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">تعداد سفارش</p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {formatFaNumber(info.orderCount)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">مجموع خرید</p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {formatToman(info.totalSpent)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs text-slate-500">آخرین خرید</p>
              <p className="mt-1 text-xs font-semibold text-slate-800">
                {info.lastOrderAt ? formatFaDate(info.lastOrderAt) : "—"}
              </p>
            </div>
          </div>

          {info.address || info.notes ? (
            <div className="mt-4 space-y-2 rounded-xl border border-slate-200 p-4 text-sm leading-6 text-slate-600">
              {info.address ? (
                <p>
                  <span className="font-medium text-slate-700">آدرس: </span>
                  {info.address}
                </p>
              ) : null}
              {info.notes ? (
                <p>
                  <span className="font-medium text-slate-700">یادداشت: </span>
                  {info.notes}
                </p>
              ) : null}
            </div>
          ) : null}

          <h3 className="mb-3 mt-6 text-sm font-bold text-slate-800">
            سابقه سفارش‌ها
          </h3>

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />
              در حال بارگذاری سفارش‌ها...
            </div>
          ) : error ? (
            <ErrorBanner message={error} />
          ) : orders.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
              این مشتری هنوز سفارشی ندارد.
            </p>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => {
                const payment =
                  paymentLabels[order.paymentStatus] ?? {
                    label: order.paymentStatus,
                    className: "bg-slate-100 text-slate-600",
                  };
                const fulfillment =
                  fulfillmentLabels[order.fulfillmentStatus] ?? {
                    label: order.fulfillmentStatus,
                    className: "bg-slate-100 text-slate-600",
                  };
                const isCancelled = order.fulfillmentStatus === "CANCELLED";

                return (
                  <article
                    key={order.id}
                    className={`rounded-xl border p-4 ${
                      isCancelled
                        ? "border-slate-200 bg-slate-50 opacity-80"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-slate-800" dir="ltr">
                          {order.orderNumber}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                          {channelLabels[order.channel] ?? order.channel}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${fulfillment.className}`}
                        >
                          {fulfillment.label}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${payment.className}`}
                        >
                          {payment.label}
                        </span>
                      </div>
                      <span className="text-xs text-slate-400">
                        {formatFaDate(order.createdAt)}
                      </span>
                    </div>

                    <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3">
                      {order.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600"
                        >
                          <span>
                            {item.variant.product.name} — {item.variant.title}{" "}
                            <span className="text-slate-400">
                              × {formatFaNumber(item.quantity)}
                            </span>
                          </span>
                          <span className="font-medium text-slate-700">
                            {formatToman(item.lineTotal)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                      <span className="text-slate-500">
                        پرداخت‌شده: {formatToman(order.paidAmount)}
                      </span>
                      <span className="text-sm font-bold text-slate-900">
                        جمع سفارش: {formatToman(order.totalAmount)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
