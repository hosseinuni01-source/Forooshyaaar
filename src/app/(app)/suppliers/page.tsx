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

type Supplier = {
  id: string;
  name: string;
  phone: string | null;
  contactInfo: string | null;
  notes: string | null;
  createdAt: string;
  purchaseOrderCount: number;
};

type PurchaseStatus = "DRAFT" | "RECEIVED" | "CANCELLED";

type PurchaseOrder = {
  id: string;
  supplierId: string;
  status: PurchaseStatus;
  extraCost: string;
  totalCost: string;
  receivedAt: string | null;
  notes: string | null;
  createdAt: string;
  supplier: { id: string; name: string };
  itemCount: number;
};

type PurchaseOrderDetail = {
  id: string;
  supplierId: string;
  status: PurchaseStatus;
  extraCost: string;
  totalCost: string;
  receivedAt: string | null;
  notes: string | null;
  createdAt: string;
  supplier: { id: string; name: string; phone: string | null };
  items: {
    id: string;
    quantity: number;
    unitCost: string;
    lineTotal: string;
    variant: {
      id: string;
      sku: string;
      title: string;
      stock: number;
      buyPrice: string;
      product: { id: string; name: string };
    };
  }[];
};

type CatalogProduct = {
  id: string;
  name: string;
  unit: string;
  isActive: boolean;
  variants: {
    id: string;
    sku: string;
    title: string;
    buyPrice: string;
    stock: number;
  }[];
};

type ToastState = { message: string; tone: "success" | "error" };

const statusMeta: Record<PurchaseStatus, { label: string; className: string }> = {
  DRAFT: { label: "پیش‌نویس", className: "bg-amber-50 text-amber-700" },
  RECEIVED: { label: "دریافت‌شده", className: "bg-emerald-50 text-emerald-700" },
  CANCELLED: { label: "لغوشده", className: "bg-red-50 text-red-700" },
};

export default function SuppliersPage() {
  const [activeTab, setActiveTab] = useState<"suppliers" | "purchase-orders">("suppliers");
  const [toast, setToast] = useState<ToastState | null>(null);

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [suppliersLoading, setSuppliersLoading] = useState(true);
  const [suppliersError, setSuppliersError] = useState<string | null>(null);
  const [supplierSearch, setSupplierSearch] = useState("");
  const [debouncedSupplierSearch, setDebouncedSupplierSearch] = useState("");
  const supplierRequestRef = useRef(0);

  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [poLoading, setPoLoading] = useState(true);
  const [poError, setPoError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"" | PurchaseStatus>("");
  const poRequestRef = useRef(0);

  const [catalog, setCatalog] = useState<CatalogProduct[]>([]);

  const [supplierFormModal, setSupplierFormModal] = useState<
    { mode: "create" } | { mode: "edit"; supplier: Supplier } | null
  >(null);
  const [deleteSupplierModal, setDeleteSupplierModal] = useState<{
    supplier: Supplier;
  } | null>(null);
  const [createPoModal, setCreatePoModal] = useState(false);
  const [poDetailModal, setPoDetailModal] = useState<{ purchaseOrder: PurchaseOrder } | null>(
    null,
  );
  const [poActionModal, setPoActionModal] = useState<{
    action: "receive" | "cancel";
    purchaseOrder: PurchaseOrder;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(
      () => setDebouncedSupplierSearch(supplierSearch.trim()),
      300,
    );
    return () => window.clearTimeout(timer);
  }, [supplierSearch]);

  const refreshSuppliers = useCallback(async () => {
    const requestId = ++supplierRequestRef.current;
    setSuppliersLoading(true);
    setSuppliersError(null);

    const params = new URLSearchParams();
    if (debouncedSupplierSearch) params.set("search", debouncedSupplierSearch);

    try {
      const response = await fetch(`/api/suppliers?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await response.json().catch(() => null)) as {
        suppliers?: Supplier[];
        error?: string;
      } | null;

      if (requestId !== supplierRequestRef.current) return;

      if (!response.ok) {
        setSuppliersError(data?.error ?? "دریافت فهرست تأمین‌کنندگان با خطا مواجه شد.");
        return;
      }

      setSuppliers(data?.suppliers ?? []);
    } catch {
      if (requestId !== supplierRequestRef.current) return;
      setSuppliersError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      if (requestId === supplierRequestRef.current) setSuppliersLoading(false);
    }
  }, [debouncedSupplierSearch]);

  const refreshPurchaseOrders = useCallback(async () => {
    const requestId = ++poRequestRef.current;
    setPoLoading(true);
    setPoError(null);

    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);

    try {
      const response = await fetch(`/api/purchase-orders?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await response.json().catch(() => null)) as {
        purchaseOrders?: PurchaseOrder[];
        error?: string;
      } | null;

      if (requestId !== poRequestRef.current) return;

      if (!response.ok) {
        setPoError(data?.error ?? "دریافت سفارش‌های خرید با خطا مواجه شد.");
        return;
      }

      setPurchaseOrders(data?.purchaseOrders ?? []);
    } catch {
      if (requestId !== poRequestRef.current) return;
      setPoError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      if (requestId === poRequestRef.current) setPoLoading(false);
    }
  }, [statusFilter]);

  const refreshCatalog = useCallback(async () => {
    try {
      const response = await fetch("/api/products", { cache: "no-store" });
      const data = (await response.json().catch(() => null)) as {
        products?: CatalogProduct[];
      } | null;
      if (response.ok && data?.products) {
        setCatalog(data.products);
      }
    } catch {
      // Catalog is loaded again when opening the purchase order form if needed.
    }
  }, []);

  useEffect(() => {
    const requestId = ++supplierRequestRef.current;
    const params = new URLSearchParams();
    if (debouncedSupplierSearch) params.set("search", debouncedSupplierSearch);

    fetch(`/api/suppliers?${params.toString()}`, { cache: "no-store" })
      .then(async (response) => ({
        response,
        data: (await response.json().catch(() => null)) as {
          suppliers?: Supplier[];
          error?: string;
        } | null,
      }))
      .then(({ response, data }) => {
        if (requestId !== supplierRequestRef.current) return;

        if (!response.ok) {
          setSuppliersError(
            data?.error ?? "دریافت فهرست تأمین‌کنندگان با خطا مواجه شد.",
          );
          setSuppliersLoading(false);
          return;
        }

        setSuppliersError(null);
        setSuppliers(data?.suppliers ?? []);
        setSuppliersLoading(false);
      })
      .catch(() => {
        if (requestId !== supplierRequestRef.current) return;
        setSuppliersError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
        setSuppliersLoading(false);
      });
  }, [debouncedSupplierSearch]);

  useEffect(() => {
    const requestId = ++poRequestRef.current;
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);

    fetch(`/api/purchase-orders?${params.toString()}`, { cache: "no-store" })
      .then(async (response) => ({
        response,
        data: (await response.json().catch(() => null)) as {
          purchaseOrders?: PurchaseOrder[];
          error?: string;
        } | null,
      }))
      .then(({ response, data }) => {
        if (requestId !== poRequestRef.current) return;

        if (!response.ok) {
          setPoError(data?.error ?? "دریافت سفارش‌های خرید با خطا مواجه شد.");
          setPoLoading(false);
          return;
        }

        setPoError(null);
        setPurchaseOrders(data?.purchaseOrders ?? []);
        setPoLoading(false);
      })
      .catch(() => {
        if (requestId !== poRequestRef.current) return;
        setPoError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
        setPoLoading(false);
      });
  }, [statusFilter]);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/products", { cache: "no-store" })
      .then(async (response) => ({
        response,
        data: (await response.json().catch(() => null)) as {
          products?: CatalogProduct[];
        } | null,
      }))
      .then(({ response, data }) => {
        if (!cancelled && response.ok && data?.products) {
          setCatalog(data.products);
        }
      })
      .catch(() => {
        // Catalog is loaded again when opening the purchase order form.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function notify(message: string, tone: ToastState["tone"] = "success") {
    setToast({ message, tone });
  }

  return (
    <div>
      <PageHeader
        title="تأمین‌کنندگان و سفارش‌های خرید"
        description="مدیریت تأمین‌کنندگان، ثبت سفارش خرید و دریافت کالا با ثبت خودکار موجودی و میانگین قیمت خرید."
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab("suppliers")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === "suppliers"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            تأمین‌کنندگان ({formatFaNumber(suppliers.length)})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("purchase-orders")}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === "purchase-orders"
                ? "bg-slate-900 text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            سفارش‌های خرید ({formatFaNumber(purchaseOrders.length)})
          </button>
        </div>

        {activeTab === "suppliers" ? (
          <button
            type="button"
            onClick={() => setSupplierFormModal({ mode: "create" })}
            className={btnPrimary}
          >
            + تأمین‌کننده جدید
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setCreatePoModal(true);
              void refreshCatalog();
            }}
            className={btnPrimary}
          >
            + سفارش خرید جدید
          </button>
        )}
      </div>

      {activeTab === "suppliers" ? (
        <SuppliersTab
          suppliers={suppliers}
          loading={suppliersLoading}
          error={suppliersError}
          search={supplierSearch}
          onSearchChange={setSupplierSearch}
          onRetry={() => void refreshSuppliers()}
          onCreate={() => setSupplierFormModal({ mode: "create" })}
          onEdit={(supplier) => setSupplierFormModal({ mode: "edit", supplier })}
          onDelete={(supplier) => setDeleteSupplierModal({ supplier })}
        />
      ) : (
        <PurchaseOrdersTab
          purchaseOrders={purchaseOrders}
          loading={poLoading}
          error={poError}
          statusFilter={statusFilter}
          onStatusFilterChange={(value) => {
            setPoLoading(true);
            setStatusFilter(value);
          }}
          onRetry={() => void refreshPurchaseOrders()}
          onCreate={() => {
            setCreatePoModal(true);
            void refreshCatalog();
          }}
          onDetail={(purchaseOrder) => setPoDetailModal({ purchaseOrder })}
          onAction={(action, purchaseOrder) =>
            setPoActionModal({ action, purchaseOrder })
          }
        />
      )}

      {supplierFormModal ? (
        <SupplierFormModal
          key={
            supplierFormModal.mode === "edit"
              ? `edit-${supplierFormModal.supplier.id}`
              : "create"
          }
          supplier={
            supplierFormModal.mode === "edit"
              ? supplierFormModal.supplier
              : undefined
          }
          onClose={() => setSupplierFormModal(null)}
          onSaved={async (message) => {
            setSupplierFormModal(null);
            notify(message);
            await refreshSuppliers();
          }}
        />
      ) : null}

      {deleteSupplierModal ? (
        <DeleteSupplierModal
          supplier={deleteSupplierModal.supplier}
          onClose={() => setDeleteSupplierModal(null)}
          onDeleted={async (message) => {
            setDeleteSupplierModal(null);
            notify(message);
            await refreshSuppliers();
          }}
        />
      ) : null}

      {createPoModal ? (
        <CreatePurchaseOrderModal
          suppliers={suppliers}
          products={catalog}
          onClose={() => setCreatePoModal(false)}
          onCreated={async (message) => {
            setCreatePoModal(false);
            notify(message);
            await refreshPurchaseOrders();
          }}
        />
      ) : null}

      {poDetailModal ? (
        <PurchaseOrderDetailModal
          purchaseOrder={poDetailModal.purchaseOrder}
          onClose={() => setPoDetailModal(null)}
        />
      ) : null}

      {poActionModal ? (
        <PurchaseOrderActionModal
          action={poActionModal.action}
          purchaseOrder={poActionModal.purchaseOrder}
          onClose={() => setPoActionModal(null)}
          onDone={async (message) => {
            setPoActionModal(null);
            notify(message);
            await Promise.all([
              refreshPurchaseOrders(),
              refreshCatalog(),
            ]);
          }}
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

function SuppliersTab({
  suppliers,
  loading,
  error,
  search,
  onSearchChange,
  onRetry,
  onCreate,
  onEdit,
  onDelete,
}: {
  suppliers: Supplier[];
  loading: boolean;
  error: string | null;
  search: string;
  onSearchChange: (value: string) => void;
  onRetry: () => void;
  onCreate: () => void;
  onEdit: (supplier: Supplier) => void;
  onDelete: (supplier: Supplier) => void;
}) {
  return (
    <div>
      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <label htmlFor="supplier-search" className={labelClass}>
          جستجوی تأمین‌کننده
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="supplier-search"
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="نام، شماره تلفن یا اطلاعات تماس..."
            className={`${inputClass} max-w-xl flex-1`}
          />
          {search ? (
            <button type="button" onClick={() => onSearchChange("")} className={btnSecondary}>
              پاک کردن
            </button>
          ) : null}
        </div>
      </section>

      {error ? (
        <div className="space-y-3">
          <ErrorBanner message={error} />
          <button type="button" onClick={onRetry} className={btnSecondary}>
            تلاش دوباره
          </button>
        </div>
      ) : loading ? (
        <LoadingState label="در حال بارگذاری تأمین‌کنندگان..." />
      ) : suppliers.length === 0 ? (
        <EmptyState
          icon="🚚"
          title={search.trim() ? "تأمین‌کننده‌ای پیدا نشد" : "هنوز تأمین‌کننده‌ای ثبت نشده است"}
          description={
            search.trim()
              ? "عبارت جستجو را تغییر دهید."
              : "تأمین‌کنندگان خود را ثبت کنید تا بتوانید سفارش خرید برای آن‌ها ایجاد کنید."
          }
          action={
            <button type="button" onClick={onCreate} className={btnPrimary}>
              + تأمین‌کننده جدید
            </button>
          }
        />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-right text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">نام تأمین‌کننده</th>
                  <th className="px-4 py-3 font-medium">شماره تماس</th>
                  <th className="px-4 py-3 font-medium">اطلاعات تماس</th>
                  <th className="px-4 py-3 font-medium">سفارش‌های خرید</th>
                  <th className="px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suppliers.map((supplier) => (
                  <tr key={supplier.id} className="align-top hover:bg-slate-50/60">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{supplier.name}</p>
                      {supplier.notes ? (
                        <p className="mt-1 max-w-[260px] text-xs leading-5 text-slate-400">
                          {supplier.notes}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-700" dir="ltr">
                      {supplier.phone || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500" dir="ltr">
                      {supplier.contactInfo || "—"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-semibold text-slate-800">
                      {formatFaNumber(supplier.purchaseOrderCount)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <button type="button" onClick={() => onEdit(supplier)} className={btnGhost}>
                          ویرایش
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(supplier)}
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
    </div>
  );
}

function PurchaseOrdersTab({
  purchaseOrders,
  loading,
  error,
  statusFilter,
  onStatusFilterChange,
  onRetry,
  onCreate,
  onDetail,
  onAction,
}: {
  purchaseOrders: PurchaseOrder[];
  loading: boolean;
  error: string | null;
  statusFilter: "" | PurchaseStatus;
  onStatusFilterChange: (value: "" | PurchaseStatus) => void;
  onRetry: () => void;
  onCreate: () => void;
  onDetail: (purchaseOrder: PurchaseOrder) => void;
  onAction: (action: "receive" | "cancel", purchaseOrder: PurchaseOrder) => void;
}) {
  return (
    <div>
      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <label htmlFor="po-status-filter" className={labelClass}>
          فیلتر وضعیت سفارش خرید
        </label>
        <select
          id="po-status-filter"
          value={statusFilter}
          onChange={(event) =>
            onStatusFilterChange(event.target.value as "" | PurchaseStatus)
          }
          className={`${inputClass} max-w-xs`}
        >
          <option value="">همه وضعیت‌ها</option>
          <option value="DRAFT">پیش‌نویس</option>
          <option value="RECEIVED">دریافت‌شده</option>
          <option value="CANCELLED">لغوشده</option>
        </select>
      </section>

      {error ? (
        <div className="space-y-3">
          <ErrorBanner message={error} />
          <button type="button" onClick={onRetry} className={btnSecondary}>
            تلاش دوباره
          </button>
        </div>
      ) : loading ? (
        <LoadingState label="در حال بارگذاری سفارش‌های خرید..." />
      ) : purchaseOrders.length === 0 ? (
        <EmptyState
          icon="🧾"
          title={
            statusFilter
              ? "سفارش خریدی با این وضعیت وجود ندارد"
              : "هنوز سفارش خریدی ثبت نشده است"
          }
          description="سفارش خرید پیش‌نویس ایجاد کنید و پس از تحویل کالا، آن را دریافت کنید تا موجودی و میانگین قیمت خرید به‌روزرسانی شود."
          action={
            <button type="button" onClick={onCreate} className={btnPrimary}>
              + سفارش خرید جدید
            </button>
          }
        />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-right text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">شناسه / تأمین‌کننده</th>
                  <th className="px-4 py-3 font-medium">اقلام</th>
                  <th className="px-4 py-3 font-medium">هزینه کل</th>
                  <th className="px-4 py-3 font-medium">وضعیت</th>
                  <th className="px-4 py-3 font-medium">تاریخ ثبت</th>
                  <th className="px-4 py-3 font-medium">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {purchaseOrders.map((po) => {
                  const meta = statusMeta[po.status];
                  return (
                    <tr key={po.id} className="align-top hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800">{po.supplier.name}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-slate-400" dir="ltr">
                          {po.id}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700">
                        {formatFaNumber(po.itemCount)} قلم
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-semibold text-slate-800">
                          {formatToman(po.totalCost)}
                        </p>
                        {BigInt(po.extraCost) > 0n ? (
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            شامل هزینه جانبی {formatToman(po.extraCost)}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                        {po.receivedAt ? (
                          <p className="mt-1 text-[11px] text-slate-400">
                            {formatFaDate(po.receivedAt)}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-500">
                        {formatFaDate(po.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onDetail(po)}
                            className={btnGhost}
                          >
                            جزئیات
                          </button>
                          {po.status === "DRAFT" ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onAction("receive", po)}
                                className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-700"
                              >
                                دریافت کالا
                              </button>
                              <button
                                type="button"
                                onClick={() => onAction("cancel", po)}
                                className="inline-flex items-center justify-center rounded-lg px-2.5 py-1.5 text-xs font-medium text-red-600 transition hover:bg-red-50"
                              >
                                لغو
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function SupplierFormModal({
  supplier,
  onClose,
  onSaved,
}: {
  supplier?: Supplier;
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}) {
  const isEdit = Boolean(supplier);
  const [name, setName] = useState(supplier?.name ?? "");
  const [phone, setPhone] = useState(supplier?.phone ?? "");
  const [contactInfo, setContactInfo] = useState(supplier?.contactInfo ?? "");
  const [notes, setNotes] = useState(supplier?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(
        isEdit ? `/api/suppliers/${supplier?.id}` : "/api/suppliers",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            phone: phone.trim() ? phone : null,
            contactInfo: contactInfo.trim() ? contactInfo : null,
            notes: notes.trim() ? notes : null,
          }),
        },
      );

      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "ذخیره اطلاعات تأمین‌کننده با خطا مواجه شد.");
        return;
      }

      await onSaved(
        isEdit
          ? "اطلاعات تأمین‌کننده به‌روزرسانی شد."
          : "تأمین‌کننده جدید ثبت شد.",
      );
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      title={isEdit ? "ویرایش تأمین‌کننده" : "ثبت تأمین‌کننده جدید"}
      onClose={onClose}
      size="md"
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="supplier-name" className={labelClass}>
            نام تأمین‌کننده *
          </label>
          <input
            id="supplier-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            className={inputClass}
            placeholder="مثلاً شرکت پخش آرین"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="supplier-phone" className={labelClass}>
              شماره تلفن
            </label>
            <input
              id="supplier-phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              dir="ltr"
              className={`${inputClass} text-left`}
              placeholder="02188770000"
            />
          </div>
          <div>
            <label htmlFor="supplier-contact" className={labelClass}>
              اطلاعات تماس (ایمیل / آیدی)
            </label>
            <input
              id="supplier-contact"
              value={contactInfo}
              onChange={(event) => setContactInfo(event.target.value)}
              dir="ltr"
              className={`${inputClass} text-left`}
              placeholder="info@supplier.example"
            />
          </div>
        </div>

        <div>
          <label htmlFor="supplier-notes" className={labelClass}>
            یادداشت
          </label>
          <textarea
            id="supplier-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={3}
            className={inputClass}
            placeholder="شرایط تسویه، نوع کالا یا توضیحات دیگر (اختیاری)"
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
                : "ثبت تأمین‌کننده"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function DeleteSupplierModal({
  supplier,
  onClose,
  onDeleted,
}: {
  supplier: Supplier;
  onClose: () => void;
  onDeleted: (message: string) => void | Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleDelete() {
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/suppliers/${supplier.id}`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        message?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "حذف تأمین‌کننده با خطا مواجه شد.");
        return;
      }

      await onDeleted(data?.message ?? "تأمین‌کننده با موفقیت حذف شد.");
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal title="حذف تأمین‌کننده" onClose={onClose} size="sm">
      <div className="space-y-4">
        <p className="text-sm leading-7 text-slate-600">
          آیا از حذف تأمین‌کننده «
          <span className="font-semibold text-slate-900">{supplier.name}</span>»
          مطمئن هستید؟
        </p>
        {supplier.purchaseOrderCount > 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
            این تأمین‌کننده در {formatFaNumber(supplier.purchaseOrderCount)} سفارش
            خرید استفاده شده است؛ برای حفظ سوابق مالی امکان حذف آن وجود ندارد.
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

type PurchaseItemDraft = {
  variantId: string;
  quantity: string;
  unitCost: string;
};

function CreatePurchaseOrderModal({
  suppliers,
  products,
  onClose,
  onCreated,
}: {
  suppliers: Supplier[];
  products: CatalogProduct[];
  onClose: () => void;
  onCreated: (message: string) => void | Promise<void>;
}) {
  const [supplierId, setSupplierId] = useState("");
  const [extraCost, setExtraCost] = useState("0");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<PurchaseItemDraft[]>([
    { variantId: "", quantity: "1", unitCost: "" },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const allVariants = products.flatMap((product) =>
    product.variants.map((variant) => ({
      ...variant,
      productName: product.name,
      unit: product.unit,
    })),
  );

  function findVariant(variantId: string) {
    return allVariants.find((variant) => variant.id === variantId);
  }

  function updateItem(index: number, patch: Partial<PurchaseItemDraft>) {
    setItems((current) =>
      current.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  function handleVariantChange(index: number, variantId: string) {
    const variant = findVariant(variantId);
    updateItem(index, {
      variantId,
      unitCost: variant ? variant.buyPrice : items[index].unitCost,
    });
  }

  let subtotal = 0n;
  let hasInvalidNumber = false;
  for (const item of items) {
    try {
      const qty = BigInt(item.quantity.trim() === "" ? "0" : item.quantity.trim());
      const cost = BigInt(item.unitCost.trim() === "" ? "0" : item.unitCost.trim());
      if (qty < 0n || cost < 0n) hasInvalidNumber = true;
      subtotal += qty * cost;
    } catch {
      hasInvalidNumber = true;
    }
  }
  let extraPreview = 0n;
  try {
    extraPreview = BigInt(extraCost.trim() === "" ? "0" : extraCost.trim());
    if (extraPreview < 0n) hasInvalidNumber = true;
  } catch {
    hasInvalidNumber = true;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/purchase-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          supplierId,
          extraCost: extraCost.trim() === "" ? "0" : extraCost.trim(),
          notes: notes.trim() ? notes : null,
          items: items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity === "" ? 0 : Number(item.quantity),
            unitCost: item.unitCost,
          })),
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "ثبت سفارش خرید با خطا مواجه شد.");
        return;
      }

      await onCreated("سفارش خرید پیش‌نویس با موفقیت ثبت شد.");
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      title="ثبت سفارش خرید جدید"
      subtitle="سفارش به صورت پیش‌نویس ثبت می‌شود و تا زمان «دریافت کالا» تأثیری بر موجودی و قیمت خرید ندارد."
      onClose={onClose}
      size="lg"
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        {suppliers.length === 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
            ابتدا از تب «تأمین‌کنندگان» حداقل یک تأمین‌کننده ثبت کنید.
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="po-supplier" className={labelClass}>
              تأمین‌کننده *
            </label>
            <select
              id="po-supplier"
              value={supplierId}
              onChange={(event) => setSupplierId(event.target.value)}
              required
              className={inputClass}
            >
              <option value="">انتخاب تأمین‌کننده</option>
              {suppliers.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="po-extra-cost" className={labelClass}>
              هزینه جانبی (ارسال، بسته‌بندی و ...) به تومان
            </label>
            <input
              id="po-extra-cost"
              value={extraCost}
              onChange={(event) => setExtraCost(event.target.value)}
              inputMode="numeric"
              dir="ltr"
              className={`${inputClass} text-left`}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="po-notes" className={labelClass}>
              یادداشت
            </label>
            <textarea
              id="po-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={2}
              className={inputClass}
              placeholder="توضیحات سفارش خرید (اختیاری)"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-800">اقلام سفارش</h3>
            <button
              type="button"
              onClick={() =>
                setItems((current) => [
                  ...current,
                  { variantId: "", quantity: "1", unitCost: "" },
                ])
              }
              className={btnSecondary}
            >
              + افزودن قلم
            </button>
          </div>

          {allVariants.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 px-4 py-4 text-xs text-slate-500">
              هنوز واریانتی در فروشگاه ثبت نشده است. ابتدا از بخش «محصولات و موجودی» محصول و واریانت ایجاد کنید.
            </p>
          ) : null}

          {items.map((item, index) => {
            const variant = findVariant(item.variantId);
            let lineTotal: bigint | null = null;
            try {
              lineTotal =
                BigInt(item.quantity.trim() === "" ? "0" : item.quantity.trim()) *
                BigInt(item.unitCost.trim() === "" ? "0" : item.unitCost.trim());
            } catch {
              lineTotal = null;
            }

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
                          current.filter((_, i) => i !== index),
                        )
                      }
                      className="text-xs font-medium text-red-600 hover:underline"
                    >
                      حذف قلم
                    </button>
                  ) : null}
                </div>

                <div className="grid gap-3 sm:grid-cols-[2fr_0.7fr_1fr]">
                  <div>
                    <label className={labelClass}>واریانت *</label>
                    <select
                      value={item.variantId}
                      onChange={(event) =>
                        handleVariantChange(index, event.target.value)
                      }
                      required
                      className={inputClass}
                    >
                      <option value="">انتخاب کالا</option>
                      {allVariants.map((variant) => (
                        <option key={variant.id} value={variant.id}>
                          {variant.productName} — {variant.title} ({variant.sku}) — موجودی:{" "}
                          {variant.stock} {variant.unit}
                        </option>
                      ))}
                    </select>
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
                      required
                      dir="ltr"
                      className={`${inputClass} text-left`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>قیمت خرید واحد (تومان) *</label>
                    <input
                      value={item.unitCost}
                      onChange={(event) =>
                        updateItem(index, { unitCost: event.target.value })
                      }
                      required
                      inputMode="numeric"
                      dir="ltr"
                      className={`${inputClass} text-left`}
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    آخرین قیمت خرید ثبت‌شده:{" "}
                    {variant ? formatToman(variant.buyPrice) : "—"}
                  </span>
                  <span className="font-medium text-slate-700">
                    جمع این قلم: {lineTotal !== null ? formatToman(lineTotal) : "نامعتبر"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-600">جمع اقلام</span>
            <span className="font-medium text-slate-800">
              {hasInvalidNumber ? "—" : formatToman(subtotal)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center justify-between text-sm">
            <span className="text-slate-600">هزینه جانبی</span>
            <span className="font-medium text-slate-800">
              {hasInvalidNumber ? "—" : formatToman(extraPreview)}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-900">
            <span>هزینه کل سفارش خرید</span>
            <span>
              {hasInvalidNumber ? "—" : formatToman(subtotal + extraPreview)}
            </span>
          </div>
        </div>

        {error ? <ErrorBanner message={error} /> : null}

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={btnSecondary}>
            انصراف
          </button>
          <button
            type="submit"
            disabled={isSubmitting || suppliers.length === 0 || allVariants.length === 0}
            className={btnPrimary}
          >
            {isSubmitting ? "در حال ثبت..." : "ثبت سفارش خرید پیش‌نویس"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function PurchaseOrderDetailModal({
  purchaseOrder,
  onClose,
}: {
  purchaseOrder: PurchaseOrder;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<PurchaseOrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/purchase-orders/${purchaseOrder.id}`, {
          cache: "no-store",
        });
        const data = (await response.json().catch(() => null)) as {
          purchaseOrder?: PurchaseOrderDetail;
          error?: string;
        } | null;

        if (cancelled) return;

        if (!response.ok) {
          setError(data?.error ?? "دریافت جزئیات سفارش خرید با خطا مواجه شد.");
          return;
        }

        setDetail(data?.purchaseOrder ?? null);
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
  }, [purchaseOrder.id]);

  const meta = statusMeta[purchaseOrder.status];

  return (
    <Modal
      title="جزئیات سفارش خرید"
      subtitle={`تأمین‌کننده: ${purchaseOrder.supplier.name}`}
      onClose={onClose}
      size="lg"
    >
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />
          در حال بارگذاری جزئیات...
        </div>
      ) : error ? (
        <ErrorBanner message={error} />
      ) : !detail ? (
        <p className="py-8 text-center text-sm text-slate-500">سفارش خرید یافت نشد.</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`rounded-full px-2.5 py-1 font-medium ${meta.className}`}>
              {meta.label}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
              ثبت: {formatFaDate(detail.createdAt)}
            </span>
            {detail.receivedAt ? (
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">
                دریافت: {formatFaDate(detail.receivedAt)}
              </span>
            ) : null}
            {detail.supplier.phone ? (
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600" dir="ltr">
                {detail.supplier.phone}
              </span>
            ) : null}
          </div>

          {detail.notes ? (
            <p className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600">
              {detail.notes}
            </p>
          ) : null}

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[620px] text-right text-sm">
              <thead className="bg-slate-50 text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-2.5 font-medium">کالا / واریانت</th>
                  <th className="px-3 py-2.5 font-medium">تعداد</th>
                  <th className="px-3 py-2.5 font-medium">قیمت خرید واحد</th>
                  <th className="px-3 py-2.5 font-medium">جمع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {detail.items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-slate-800">
                        {item.variant.product.name}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.variant.title}{" "}
                        <span className="font-mono text-slate-400" dir="ltr">
                          ({item.variant.sku})
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        موجودی فعلی واریانت: {formatFaNumber(item.variant.stock)} — میانگین
                        قیمت خرید: {formatToman(item.variant.buyPrice)}
                      </p>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                      {formatFaNumber(item.quantity)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-700">
                      {formatToman(item.unitCost)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap font-medium text-slate-800">
                      {formatToman(item.lineTotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">هزینه جانبی</span>
              <span className="font-medium text-slate-800">
                {formatToman(detail.extraCost)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
              <span>هزینه کل</span>
              <span>{formatToman(detail.totalCost)}</span>
            </div>
          </div>
          <p className="text-[11px] leading-5 text-slate-400">
            شناسه سفارش خرید: <span className="font-mono" dir="ltr">{detail.id}</span>
          </p>
        </div>
      )}
    </Modal>
  );
}

function PurchaseOrderActionModal({
  action,
  purchaseOrder,
  onClose,
  onDone,
}: {
  action: "receive" | "cancel";
  purchaseOrder: PurchaseOrder;
  onClose: () => void;
  onDone: (message: string) => void | Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isReceive = action === "receive";

  async function handleConfirm() {
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(
        `/api/purchase-orders/${purchaseOrder.id}/${isReceive ? "receive" : "cancel"}`,
        { method: "POST" },
      );
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setError(
          data?.error ??
            (isReceive
              ? "دریافت سفارش خرید با خطا مواجه شد."
              : "لغو سفارش خرید با خطا مواجه شد."),
        );
        return;
      }

      await onDone(
        isReceive
          ? "کالا دریافت شد؛ موجودی و میانگین قیمت خرید واریانت‌ها به‌روزرسانی شد."
          : "سفارش خرید لغو شد.",
      );
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      title={isReceive ? "دریافت کالا و ثبت در انبار" : "لغو سفارش خرید پیش‌نویس"}
      onClose={onClose}
      size="sm"
    >
      <div className="space-y-4">
        <p className="text-sm leading-7 text-slate-600">
          {isReceive ? (
            <>
              با تأیید دریافت سفارش خرید از تأمین‌کننده «
              <span className="font-semibold text-slate-900">
                {purchaseOrder.supplier.name}
              </span>
              » با هزینه کل{" "}
              <span className="font-semibold text-slate-900">
                {formatToman(purchaseOrder.totalCost)}
              </span>
              ، موجودی {formatFaNumber(purchaseOrder.itemCount)} قلم کالا افزایش یافته،
              میانگین قیمت خرید هر واریانت به‌روزرسانی می‌شود و گردش «ورود از سفارش خرید»
              در انبار ثبت خواهد شد. این عملیات غیرقابل بازگشت است.
            </>
          ) : (
            <>
              آیا از لغو سفارش خرید پیش‌نویس مربوط به تأمین‌کننده «
              <span className="font-semibold text-slate-900">
                {purchaseOrder.supplier.name}
              </span>
              » مطمئن هستید؟ سفارش‌های لغوشده قابل دریافت یا ویرایش نیستند.
            </>
          )}
        </p>

        {error ? <ErrorBanner message={error} /> : null}

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={btnSecondary}>
            انصراف
          </button>
          <button
            type="button"
            onClick={() => void handleConfirm()}
            disabled={isSubmitting}
            className={
              isReceive
                ? "inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                : btnDanger
            }
          >
            {isSubmitting
              ? "در حال انجام..."
              : isReceive
                ? "تأیید دریافت کالا"
                : "تأیید لغو سفارش"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
