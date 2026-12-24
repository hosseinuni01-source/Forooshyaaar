"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import AttributeEditor, {
  attributesToRows,
  rowsToAttributes,
  type AttributeRow,
} from "@/components/AttributeEditor";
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

type Category = { id: string; name: string; productCount?: number };

type Variant = {
  id: string;
  productId: string;
  sku: string;
  title: string;
  attributes: Record<string, string>;
  buyPrice: string;
  salePrice: string;
  stock: number;
  minStock: number;
  soldLast30Days: number;
  isLowStock: boolean;
  createdAt: string;
};

type Product = {
  id: string;
  name: string;
  description: string | null;
  unit: string;
  isActive: boolean;
  categoryId: string | null;
  category: { id: string; name: string } | null;
  variants: Variant[];
  createdAt: string;
};

type Quota = {
  planTier: "FREE" | "PRO";
  maxProducts: number | null;
  currentProducts: number;
  remaining: number | null;
};

type Movement = {
  id: string;
  type: "SALE_OUT" | "ORDER_CANCEL_IN" | "PURCHASE_IN" | "MANUAL_ADJUST";
  quantityDelta: number;
  reason: string;
  referenceType: string | null;
  referenceId: string | null;
  createdAt: string;
  createdByUser: { id: string; fullName: string } | null;
};

type ToastState = { message: string; tone: "success" | "error" };

const movementLabels: Record<Movement["type"], string> = {
  SALE_OUT: "فروش",
  ORDER_CANCEL_IN: "بازگشت از لغو سفارش",
  PURCHASE_IN: "ورود از سفارش خرید",
  MANUAL_ADJUST: "اصلاح دستی",
};

const movementStyles: Record<Movement["type"], string> = {
  SALE_OUT: "bg-red-50 text-red-700",
  ORDER_CANCEL_IN: "bg-emerald-50 text-emerald-700",
  PURCHASE_IN: "bg-sky-50 text-sky-700",
  MANUAL_ADJUST: "bg-amber-50 text-amber-700",
};

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [quota, setQuota] = useState<Quota | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [includeInactive, setIncludeInactive] = useState(false);

  const [productModal, setProductModal] = useState<
    { mode: "create" } | { mode: "edit"; product: Product } | null
  >(null);
  const [variantModal, setVariantModal] = useState<{
    product: Product;
    variant?: Variant;
  } | null>(null);
  const [adjustModal, setAdjustModal] = useState<{ variant: Variant } | null>(null);
  const [ledgerModal, setLedgerModal] = useState<{ variant: Variant } | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ product: Product } | null>(null);
  const [categoryModal, setCategoryModal] = useState(false);

  const requestIdRef = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadCategories = useCallback(async () => {
    try {
      const response = await fetch("/api/categories", { cache: "no-store" });
      const data = (await response.json().catch(() => null)) as {
        categories?: Category[];
      } | null;
      if (response.ok && data?.categories) {
        setCategories(data.categories);
      }
    } catch {
      // Category filter stays usable with previously loaded options.
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/categories", { cache: "no-store" })
      .then(async (response) => ({
        response,
        data: (await response.json().catch(() => null)) as {
          categories?: Category[];
        } | null,
      }))
      .then(({ response, data }) => {
        if (!cancelled && response.ok && data?.categories) {
          setCategories(data.categories);
        }
      })
      .catch(() => {
        // Category filter stays usable with previously loaded options.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const refreshProducts = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (categoryFilter) params.set("categoryId", categoryFilter);
    if (lowStockOnly) params.set("lowStock", "true");
    if (includeInactive) params.set("includeInactive", "true");

    try {
      const response = await fetch(`/api/products?${params.toString()}`, {
        cache: "no-store",
      });
      const data = (await response.json().catch(() => null)) as {
        products?: Product[];
        quota?: Quota;
        error?: string;
      } | null;

      if (requestId !== requestIdRef.current) return;

      if (!response.ok) {
        setError(data?.error ?? "دریافت فهرست محصولات با خطا مواجه شد.");
        return;
      }

      setProducts(data?.products ?? []);
      if (data?.quota) setQuota(data.quota);
    } catch {
      if (requestId !== requestIdRef.current) return;
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [debouncedSearch, categoryFilter, lowStockOnly, includeInactive]);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (categoryFilter) params.set("categoryId", categoryFilter);
    if (lowStockOnly) params.set("lowStock", "true");
    if (includeInactive) params.set("includeInactive", "true");

    fetch(`/api/products?${params.toString()}`, { cache: "no-store" })
      .then(async (response) => ({
        response,
        data: (await response.json().catch(() => null)) as {
          products?: Product[];
          quota?: Quota;
          error?: string;
        } | null,
      }))
      .then(({ response, data }) => {
        if (requestId !== requestIdRef.current) return;

        if (!response.ok) {
          setError(data?.error ?? "دریافت فهرست محصولات با خطا مواجه شد.");
          setLoading(false);
          return;
        }

        setError(null);
        setProducts(data?.products ?? []);
        if (data?.quota) setQuota(data.quota);
        setLoading(false);
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
        setLoading(false);
      });
  }, [debouncedSearch, categoryFilter, lowStockOnly, includeInactive]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const quotaFull = quota?.remaining === 0;
  const hasFilters =
    search.trim().length > 0 ||
    categoryFilter.length > 0 ||
    lowStockOnly ||
    includeInactive;

  function notify(message: string, tone: ToastState["tone"] = "success") {
    setToast({ message, tone });
  }

  async function afterMutation(message: string) {
    notify(message);
    await Promise.all([refreshProducts(), loadCategories()]);
  }

  return (
    <div>
      <PageHeader
        title="محصولات و موجودی"
        description="مدیریت کالاها، واریانت‌ها، قیمت‌ها و گردش موجودی انبار فروشگاه."
        actions={
          <>
            <button
              type="button"
              onClick={() => setCategoryModal(true)}
              className={btnSecondary}
            >
              + دسته‌بندی جدید
            </button>
            <button
              type="button"
              onClick={() => setProductModal({ mode: "create" })}
              disabled={quotaFull}
              title={
                quotaFull
                  ? "سقف تعداد محصولات پلن فعلی تکمیل شده است."
                  : undefined
              }
              className={btnPrimary}
            >
              + محصول جدید
            </button>
          </>
        }
      />

      {quota ? (
        <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-800">
                ظرفیت محصولات پلن{" "}
                <span
                  className={`mr-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    quota.planTier === "PRO"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {quota.planTier === "PRO" ? "حرفه‌ای (PRO)" : "رایگان (FREE)"}
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {quota.maxProducts === null
                  ? "در پلن حرفه‌ای محدودیتی برای تعداد محصولات فعال وجود ندارد."
                  : `${formatFaNumber(quota.currentProducts)} محصول فعال از ${formatFaNumber(
                      quota.maxProducts,
                    )} محصول مجاز؛ ${formatFaNumber(
                      quota.remaining ?? 0,
                    )} ظرفیت باقی‌مانده.`}
              </p>
            </div>
            {quotaFull ? (
              <span className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700">
                ظرفیت پلن تکمیل شده است
              </span>
            ) : null}
          </div>
          {quota.maxProducts !== null ? (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all ${
                  quotaFull ? "bg-red-500" : "bg-slate-900"
                }`}
                style={{
                  width: `${Math.min(
                    100,
                    (quota.currentProducts / Math.max(1, quota.maxProducts)) * 100,
                  )}%`,
                }}
              />
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_auto_auto] md:items-end">
          <div>
            <label htmlFor="product-search" className={labelClass}>
              جستجو
            </label>
            <input
              id="product-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="نام محصول، واریانت یا کد SKU..."
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="product-category-filter" className={labelClass}>
              دسته‌بندی
            </label>
            <select
              id="product-category-filter"
              value={categoryFilter}
              onChange={(event) => {
                setCategoryFilter(event.target.value);
                setLoading(true);
              }}
              className={inputClass}
            >
              <option value="">همه دسته‌ها</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(event) => {
                setLowStockOnly(event.target.checked);
                setLoading(true);
              }}
              className="h-4 w-4 accent-slate-900"
            />
            فقط کم‌موجودی
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(event) => {
                setIncludeInactive(event.target.checked);
                setLoading(true);
              }}
              className="h-4 w-4 accent-slate-900"
            />
            نمایش غیرفعال‌ها
          </label>
        </div>
      </section>

      {error ? (
        <div className="space-y-3">
          <ErrorBanner message={error} />
          <button type="button" onClick={() => void refreshProducts()} className={btnSecondary}>
            تلاش دوباره
          </button>
        </div>
      ) : loading ? (
        <LoadingState label="در حال بارگذاری محصولات..." />
      ) : products.length === 0 ? (
        <EmptyState
          icon="📦"
          title={hasFilters ? "محصولی با این فیلترها پیدا نشد" : "هنوز محصولی ثبت نشده است"}
          description={
            hasFilters
              ? "عبارت جستجو یا فیلترها را تغییر دهید."
              : "اولین محصول فروشگاه را همراه با واریانت‌ها و موجودی اولیه ثبت کنید."
          }
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCategoryFilter("");
                  setLowStockOnly(false);
                  setIncludeInactive(false);
                }}
                className={btnSecondary}
              >
                پاک کردن فیلترها
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setProductModal({ mode: "create" })}
                disabled={quotaFull}
                className={btnPrimary}
              >
                + محصول جدید
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          {products.map((product) => {
            const totalStock = product.variants.reduce(
              (sum, variant) => sum + variant.stock,
              0,
            );
            const lowStockCount = product.variants.filter(
              (variant) => variant.isLowStock,
            ).length;

            return (
              <section
                key={product.id}
                className={`overflow-hidden rounded-2xl border bg-white shadow-sm ${
                  product.isActive ? "border-slate-200" : "border-slate-300 opacity-80"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">
                        {product.name}
                      </h2>
                      {product.category ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          {product.category.name}
                        </span>
                      ) : null}
                      {!product.isActive ? (
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                          غیرفعال
                        </span>
                      ) : null}
                      {lowStockCount > 0 ? (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                          {formatFaNumber(lowStockCount)} واریانت کم‌موجودی
                        </span>
                      ) : null}
                    </div>
                    {product.description ? (
                      <p className="mt-1.5 text-sm leading-6 text-slate-500">
                        {product.description}
                      </p>
                    ) : null}
                    <p className="mt-1.5 text-xs text-slate-400">
                      واحد: {product.unit} • مجموع موجودی:{" "}
                      {formatFaNumber(totalStock)} • تعداد واریانت‌ها:{" "}
                      {formatFaNumber(product.variants.length)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setVariantModal({ product })}
                      className={btnSecondary}
                    >
                      + واریانت
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setProductModal({ mode: "edit", product })
                      }
                      className={btnSecondary}
                    >
                      ویرایش محصول
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteModal({ product })}
                      className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
                    >
                      حذف
                    </button>
                  </div>
                </div>

                {product.variants.length === 0 ? (
                  <p className="px-5 py-6 text-sm text-slate-500">
                    این محصول هنوز واریانتی ندارد.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[860px] text-right text-sm">
                      <thead className="bg-slate-50 text-xs text-slate-500">
                        <tr>
                          <th className="px-4 py-3 font-medium">واریانت</th>
                          <th className="px-4 py-3 font-medium">قیمت خرید</th>
                          <th className="px-4 py-3 font-medium">قیمت فروش</th>
                          <th className="px-4 py-3 font-medium">موجودی</th>
                          <th className="px-4 py-3 font-medium">فروش ۳۰ روز</th>
                          <th className="px-4 py-3 font-medium">عملیات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {product.variants.map((variant) => (
                          <tr key={variant.id} className="align-top">
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-800">
                                {variant.title}
                              </p>
                              <p className="mt-0.5 font-mono text-xs text-slate-400" dir="ltr">
                                {variant.sku}
                              </p>
                              {Object.keys(variant.attributes ?? {}).length > 0 ? (
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  {Object.entries(variant.attributes).map(
                                    ([key, value]) => (
                                      <span
                                        key={key}
                                        className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600"
                                      >
                                        {key}: {value}
                                      </span>
                                    ),
                                  )}
                                </div>
                              ) : null}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                              {formatToman(variant.buyPrice)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap font-medium text-slate-800">
                              {formatToman(variant.salePrice)}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={`font-semibold ${
                                  variant.isLowStock
                                    ? "text-amber-700"
                                    : "text-slate-800"
                                }`}
                              >
                                {formatFaNumber(variant.stock)} {product.unit}
                              </span>
                              <span className="mt-0.5 block text-[11px] text-slate-400">
                                حداقل: {formatFaNumber(variant.minStock)}
                              </span>
                              {variant.isLowStock ? (
                                <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                                  کم‌موجودی
                                </span>
                              ) : null}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                              {formatFaNumber(variant.soldLast30Days)}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setVariantModal({ product, variant })
                                  }
                                  className={btnGhost}
                                >
                                  ویرایش
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setAdjustModal({ variant })}
                                  className={btnGhost}
                                >
                                  اصلاح موجودی
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setLedgerModal({ variant })}
                                  className={btnGhost}
                                >
                                  گردش انبار
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {productModal ? (
        <ProductFormModal
          key={productModal.mode === "edit" ? `edit-${productModal.product.id}` : "create"}
          mode={productModal.mode}
          product={productModal.mode === "edit" ? productModal.product : undefined}
          categories={categories}
          onClose={() => setProductModal(null)}
          onSaved={async (message) => {
            setProductModal(null);
            await afterMutation(message);
          }}
        />
      ) : null}

      {variantModal ? (
        <VariantFormModal
          key={variantModal.variant?.id ?? `new-${variantModal.product.id}`}
          product={variantModal.product}
          variant={variantModal.variant}
          onClose={() => setVariantModal(null)}
          onSaved={async (message) => {
            setVariantModal(null);
            await afterMutation(message);
          }}
        />
      ) : null}

      {adjustModal ? (
        <AdjustStockModal
          variant={adjustModal.variant}
          onClose={() => setAdjustModal(null)}
          onSaved={async (message) => {
            setAdjustModal(null);
            await afterMutation(message);
          }}
        />
      ) : null}

      {ledgerModal ? (
        <LedgerModal
          variant={ledgerModal.variant}
          onClose={() => setLedgerModal(null)}
        />
      ) : null}

      {deleteModal ? (
        <DeleteProductModal
          product={deleteModal.product}
          onClose={() => setDeleteModal(null)}
          onDeleted={async (message) => {
            setDeleteModal(null);
            await afterMutation(message);
          }}
        />
      ) : null}

      {categoryModal ? (
        <CategoryModal
          onClose={() => setCategoryModal(false)}
          onSaved={async (message) => {
            setCategoryModal(false);
            notify(message);
            await loadCategories();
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

type VariantDraft = {
  sku: string;
  title: string;
  buyPrice: string;
  salePrice: string;
  stock: string;
  minStock: string;
  attributes: AttributeRow[];
};

function emptyVariantDraft(): VariantDraft {
  return {
    sku: "",
    title: "",
    buyPrice: "",
    salePrice: "",
    stock: "0",
    minStock: "0",
    attributes: [{ key: "", value: "" }],
  };
}

function ProductFormModal({
  mode,
  product,
  categories,
  onClose,
  onSaved,
}: {
  mode: "create" | "edit";
  product?: Product;
  categories: Category[];
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? "");
  const [unit, setUnit] = useState(product?.unit ?? "عدد");
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  const [variants, setVariants] = useState<VariantDraft[]>([emptyVariantDraft()]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateVariant(index: number, patch: Partial<VariantDraft>) {
    setVariants((current) =>
      current.map((variant, i) => (i === index ? { ...variant, ...patch } : variant)),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      let response: Response;

      if (mode === "create") {
        response = await fetch("/api/products", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            description: description.trim() ? description : null,
            categoryId: categoryId || null,
            unit,
            variants: variants.map((variant) => ({
              sku: variant.sku,
              title: variant.title,
              attributes: rowsToAttributes(variant.attributes),
              buyPrice: variant.buyPrice,
              salePrice: variant.salePrice,
              stock: variant.stock === "" ? 0 : Number(variant.stock),
              minStock: variant.minStock === "" ? 0 : Number(variant.minStock),
            })),
          }),
        });
      } else if (product) {
        response = await fetch(`/api/products/${product.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            description: description.trim() ? description : null,
            categoryId: categoryId || null,
            unit,
            isActive,
          }),
        });
      } else {
        return;
      }

      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "ذخیره محصول با خطا مواجه شد.");
        return;
      }

      await onSaved(
        mode === "create" ? "محصول با موفقیت ایجاد شد." : "اطلاعات محصول به‌روزرسانی شد.",
      );
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      title={mode === "create" ? "ثبت محصول جدید" : "ویرایش محصول"}
      subtitle={
        mode === "create"
          ? "محصول را همراه با حداقل یک واریانت تعریف کنید. موجودی اولیه در گردش انبار ثبت می‌شود."
          : "اطلاعات پایه محصول را ویرایش کنید؛ واریانت‌ها از جدول محصول قابل مدیریت هستند."
      }
      onClose={onClose}
      size="lg"
    >
      <form className="space-y-5" onSubmit={handleSubmit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="product-name" className={labelClass}>
              نام محصول *
            </label>
            <input
              id="product-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              className={inputClass}
              placeholder="مثلاً گوشی موبایل Galaxy A55"
            />
          </div>

          <div>
            <label htmlFor="product-category" className={labelClass}>
              دسته‌بندی
            </label>
            <select
              id="product-category"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className={inputClass}
            >
              <option value="">بدون دسته‌بندی</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="product-unit" className={labelClass}>
              واحد شمارش *
            </label>
            <input
              id="product-unit"
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
              required
              className={inputClass}
              placeholder="عدد"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="product-description" className={labelClass}>
              توضیحات
            </label>
            <textarea
              id="product-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={2}
              className={inputClass}
              placeholder="توضیح کوتاه درباره محصول (اختیاری)"
            />
          </div>

          {mode === "edit" ? (
            <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
                className="h-4 w-4 accent-slate-900"
              />
              محصول فعال باشد و در فهرست اصلی نمایش داده شود
            </label>
          ) : null}
        </div>

        {mode === "create" ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-800">واریانت‌ها</h3>
              <button
                type="button"
                onClick={() => setVariants((current) => [...current, emptyVariantDraft()])}
                className={btnSecondary}
              >
                + افزودن واریانت
              </button>
            </div>

            {variants.map((variant, index) => (
              <div
                key={index}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-600">
                    واریانت {formatFaNumber(index + 1)}
                  </p>
                  {variants.length > 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setVariants((current) =>
                          current.filter((_, i) => i !== index),
                        )
                      }
                      className="text-xs font-medium text-red-600 hover:underline"
                    >
                      حذف واریانت
                    </button>
                  ) : null}
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className={labelClass}>عنوان واریانت *</label>
                    <input
                      value={variant.title}
                      onChange={(event) =>
                        updateVariant(index, { title: event.target.value })
                      }
                      required
                      className={inputClass}
                      placeholder="مثلاً ۱۲۸ گیگابایت مشکی"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>کد SKU *</label>
                    <input
                      value={variant.sku}
                      onChange={(event) =>
                        updateVariant(index, { sku: event.target.value })
                      }
                      required
                      dir="ltr"
                      className={`${inputClass} text-left font-mono`}
                      placeholder="SKU-001"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>قیمت خرید (تومان) *</label>
                    <input
                      value={variant.buyPrice}
                      onChange={(event) =>
                        updateVariant(index, { buyPrice: event.target.value })
                      }
                      required
                      inputMode="numeric"
                      dir="ltr"
                      className={`${inputClass} text-left`}
                      placeholder="مثلاً 14500000"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>قیمت فروش (تومان) *</label>
                    <input
                      value={variant.salePrice}
                      onChange={(event) =>
                        updateVariant(index, { salePrice: event.target.value })
                      }
                      required
                      inputMode="numeric"
                      dir="ltr"
                      className={`${inputClass} text-left`}
                      placeholder="مثلاً 16200000"
                    />
                  </div>
                  <div>
                    <label className={labelClass}>موجودی اولیه</label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={variant.stock}
                      onChange={(event) =>
                        updateVariant(index, { stock: event.target.value })
                      }
                      dir="ltr"
                      className={`${inputClass} text-left`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>حداقل موجودی (هشدار)</label>
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={variant.minStock}
                      onChange={(event) =>
                        updateVariant(index, { minStock: event.target.value })
                      }
                      dir="ltr"
                      className={`${inputClass} text-left`}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <AttributeEditor
                      rows={variant.attributes}
                      onChange={(rows) => updateVariant(index, { attributes: rows })}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        {error ? <ErrorBanner message={error} /> : null}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={btnSecondary}>
            انصراف
          </button>
          <button type="submit" disabled={isSubmitting} className={btnPrimary}>
            {isSubmitting
              ? "در حال ذخیره..."
              : mode === "create"
                ? "ایجاد محصول"
                : "ذخیره تغییرات"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function VariantFormModal({
  product,
  variant,
  onClose,
  onSaved,
}: {
  product: Product;
  variant?: Variant;
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}) {
  const isEdit = Boolean(variant);
  const [sku, setSku] = useState(variant?.sku ?? "");
  const [title, setTitle] = useState(variant?.title ?? "");
  const [buyPrice, setBuyPrice] = useState(variant?.buyPrice ?? "");
  const [salePrice, setSalePrice] = useState(variant?.salePrice ?? "");
  const [stock, setStock] = useState("0");
  const [minStock, setMinStock] = useState(String(variant?.minStock ?? 0));
  const [attributes, setAttributes] = useState<AttributeRow[]>(
    attributesToRows(variant?.attributes),
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const payload: Record<string, unknown> = {
      sku,
      title,
      attributes: rowsToAttributes(attributes),
      buyPrice,
      salePrice,
      minStock: minStock === "" ? 0 : Number(minStock),
    };

    if (!isEdit) {
      payload.stock = stock === "" ? 0 : Number(stock);
    }

    try {
      const response = await fetch(
        isEdit ? `/api/variants/${variant?.id}` : `/api/products/${product.id}/variants`,
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "ذخیره واریانت با خطا مواجه شد.");
        return;
      }

      await onSaved(
        isEdit ? "واریانت به‌روزرسانی شد." : "واریانت جدید به محصول اضافه شد.",
      );
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      title={isEdit ? "ویرایش واریانت" : "افزودن واریانت جدید"}
      subtitle={`محصول: ${product.name}`}
      onClose={onClose}
      size="lg"
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        {isEdit && variant ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
            موجودی فعلی این واریانت {formatFaNumber(variant.stock)} {product.unit} است.
            تغییر موجودی از این فرم مجاز نیست؛ برای افزایش یا کاهش موجودی از
            دکمه «اصلاح موجودی» با ثبت دلیل استفاده کنید.
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="variant-title" className={labelClass}>
              عنوان واریانت *
            </label>
            <input
              id="variant-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="variant-sku" className={labelClass}>
              کد SKU *
            </label>
            <input
              id="variant-sku"
              value={sku}
              onChange={(event) => setSku(event.target.value)}
              required
              dir="ltr"
              className={`${inputClass} text-left font-mono`}
            />
          </div>
          <div>
            <label htmlFor="variant-buy" className={labelClass}>
              قیمت خرید (تومان) *
            </label>
            <input
              id="variant-buy"
              value={buyPrice}
              onChange={(event) => setBuyPrice(event.target.value)}
              required
              inputMode="numeric"
              dir="ltr"
              className={`${inputClass} text-left`}
            />
          </div>
          <div>
            <label htmlFor="variant-sale" className={labelClass}>
              قیمت فروش (تومان) *
            </label>
            <input
              id="variant-sale"
              value={salePrice}
              onChange={(event) => setSalePrice(event.target.value)}
              required
              inputMode="numeric"
              dir="ltr"
              className={`${inputClass} text-left`}
            />
          </div>
          {!isEdit ? (
            <div>
              <label htmlFor="variant-stock" className={labelClass}>
                موجودی اولیه
              </label>
              <input
                id="variant-stock"
                type="number"
                min={0}
                step={1}
                value={stock}
                onChange={(event) => setStock(event.target.value)}
                dir="ltr"
                className={`${inputClass} text-left`}
              />
              <p className="mt-1 text-xs text-slate-400">
                در صورت ثبت موجودی بیشتر از صفر، گردش «موجودی اولیه» در انبار ثبت می‌شود.
              </p>
            </div>
          ) : null}
          <div>
            <label htmlFor="variant-minstock" className={labelClass}>
              حداقل موجودی (هشدار کم‌موجودی)
            </label>
            <input
              id="variant-minstock"
              type="number"
              min={0}
              step={1}
              value={minStock}
              onChange={(event) => setMinStock(event.target.value)}
              dir="ltr"
              className={`${inputClass} text-left`}
            />
          </div>
          <div className="sm:col-span-2">
            <AttributeEditor rows={attributes} onChange={setAttributes} />
          </div>
        </div>

        {error ? <ErrorBanner message={error} /> : null}

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={btnSecondary}>
            انصراف
          </button>
          <button type="submit" disabled={isSubmitting} className={btnPrimary}>
            {isSubmitting ? "در حال ذخیره..." : isEdit ? "ذخیره تغییرات" : "افزودن واریانت"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function AdjustStockModal({
  variant,
  onClose,
  onSaved,
}: {
  variant: Variant;
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}) {
  const [quantityDelta, setQuantityDelta] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/variants/${variant.id}/adjust-stock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantityDelta: quantityDelta === "" ? 0 : Number(quantityDelta),
          reason,
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "ثبت تغییر موجودی با خطا مواجه شد.");
        return;
      }

      await onSaved("موجودی واریانت با موفقیت اصلاح شد.");
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      title="اصلاح دستی موجودی"
      subtitle={`${variant.title} — کد ${variant.sku}`}
      onClose={onClose}
      size="md"
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          موجودی فعلی:{" "}
          <span className="font-bold text-slate-900">
            {formatFaNumber(variant.stock)} عدد
          </span>
        </div>

        <div>
          <label htmlFor="adjust-delta" className={labelClass}>
            مقدار تغییر موجودی *
          </label>
          <input
            id="adjust-delta"
            type="number"
            step={1}
            value={quantityDelta}
            onChange={(event) => setQuantityDelta(event.target.value)}
            required
            dir="ltr"
            className={`${inputClass} text-left`}
            placeholder="مثلاً 5 یا 3-"
          />
          <p className="mt-1.5 text-xs leading-5 text-slate-500">
            برای افزایش عدد مثبت (مثلاً 5) و برای کاهش عدد منفی (مثلاً 3-) وارد کنید.
            موجودی هرگز کمتر از صفر نخواهد شد.
          </p>
        </div>

        <div>
          <label htmlFor="adjust-reason" className={labelClass}>
            دلیل تغییر موجودی *
          </label>
          <textarea
            id="adjust-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            required
            rows={3}
            className={inputClass}
            placeholder="مثلاً شمارش انبار، مرجوعی مشتری، یا ثبت اولیه"
          />
        </div>

        {error ? <ErrorBanner message={error} /> : null}

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={btnSecondary}>
            انصراف
          </button>
          <button type="submit" disabled={isSubmitting} className={btnPrimary}>
            {isSubmitting ? "در حال ثبت..." : "ثبت تغییر موجودی"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function LedgerModal({
  variant,
  onClose,
}: {
  variant: Variant;
  onClose: () => void;
}) {
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`/api/variants/${variant.id}/movements?limit=50`, {
          cache: "no-store",
        });
        const data = (await response.json().catch(() => null)) as {
          movements?: Movement[];
          error?: string;
        } | null;

        if (cancelled) return;

        if (!response.ok) {
          setError(data?.error ?? "دریافت گردش انبار با خطا مواجه شد.");
          return;
        }

        setMovements(data?.movements ?? []);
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
  }, [variant.id]);

  return (
    <Modal
      title="گردش انبار واریانت"
      subtitle={`${variant.title} — کد ${variant.sku} — موجودی فعلی: ${formatFaNumber(
        variant.stock,
      )}`}
      onClose={onClose}
      size="lg"
    >
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-slate-700" />
          در حال بارگذاری گردش انبار...
        </div>
      ) : error ? (
        <ErrorBanner message={error} />
      ) : movements.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">
          هنوز هیچ گردش انباری برای این واریانت ثبت نشده است.
        </p>
      ) : (
        <div className="max-h-[60vh] overflow-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[640px] text-right text-sm">
            <thead className="sticky top-0 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-3 py-2.5 font-medium">تاریخ</th>
                <th className="px-3 py-2.5 font-medium">نوع</th>
                <th className="px-3 py-2.5 font-medium">تغییر</th>
                <th className="px-3 py-2.5 font-medium">دلیل</th>
                <th className="px-3 py-2.5 font-medium">ثبت‌کننده</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((movement) => (
                <tr key={movement.id}>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">
                    {formatFaDate(movement.createdAt)}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        movementStyles[movement.type]
                      }`}
                    >
                      {movementLabels[movement.type]}
                    </span>
                  </td>
                  <td
                    className={`whitespace-nowrap px-3 py-2.5 font-semibold ${
                      movement.quantityDelta >= 0 ? "text-emerald-700" : "text-red-700"
                    }`}
                  >
                    {movement.quantityDelta > 0 ? "+" : ""}
                    {formatFaNumber(movement.quantityDelta)}
                  </td>
                  <td className="px-3 py-2.5 text-xs leading-5 text-slate-600">
                    {movement.reason}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-500">
                    {movement.createdByUser?.fullName ?? "سیستم"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}

function DeleteProductModal({
  product,
  onClose,
  onDeleted,
}: {
  product: Product;
  onClose: () => void;
  onDeleted: (message: string) => void | Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const hasHistory = product.variants.length > 0;

  async function handleDelete() {
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/products/${product.id}`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        message?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "حذف محصول با خطا مواجه شد.");
        return;
      }

      await onDeleted(data?.message ?? "عملیات با موفقیت انجام شد.");
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal title="حذف یا غیرفعال‌سازی محصول" onClose={onClose} size="sm">
      <div className="space-y-4">
        <p className="text-sm leading-7 text-slate-600">
          آیا از حذف محصول «<span className="font-semibold text-slate-900">{product.name}</span>»
          مطمئن هستید؟
        </p>
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
          {hasHistory
            ? "اگر این محصول یا واریانت‌های آن سابقه سفارش، خرید یا گردش انبار داشته باشد، به‌جای حذف کامل، به صورت غیرفعال نگهداری می‌شود تا سوابق مالی حفظ شوند."
            : "در صورت نداشتن سابقه، محصول و واریانت‌های آن حذف می‌شوند."}
        </div>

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

function CategoryModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "ایجاد دسته‌بندی با خطا مواجه شد.");
        return;
      }

      await onSaved("دسته‌بندی جدید ایجاد شد.");
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal title="دسته‌بندی جدید" onClose={onClose} size="sm">
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <div>
          <label htmlFor="category-name" className={labelClass}>
            نام دسته‌بندی *
          </label>
          <input
            id="category-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            className={inputClass}
            placeholder="مثلاً لوازم جانبی"
          />
        </div>
        {error ? <ErrorBanner message={error} /> : null}
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={btnSecondary}>
            انصراف
          </button>
          <button type="submit" disabled={isSubmitting} className={btnPrimary}>
            {isSubmitting ? "در حال ذخیره..." : "ایجاد دسته‌بندی"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
