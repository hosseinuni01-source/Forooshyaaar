"use client";

import { useEffect, useRef, useState } from "react";
import {
  DeleteExpenseModal,
  ExpenseFormModal,
} from "@/components/finance/ExpenseModals";
import {
  expenseCategoryLabels,
  periodOptions,
  type Expense,
  type ExpenseCategory,
  type FinancePeriodValue,
  type FinanceSummary,
} from "@/components/finance/finance-types";
import {
  btnPrimary,
  btnSecondary,
  EmptyState,
  ErrorBanner,
  formatFaDate,
  formatFaNumber,
  LoadingState,
  PageHeader,
  Toast,
} from "@/components/ui";
import { formatToman } from "@/lib/domain/money";

type ToastState = { message: string; tone: "success" | "error" };

const paymentLabels: Record<string, { label: string; className: string }> = {
  UNPAID: { label: "پرداخت‌نشده", className: "bg-red-50 text-red-700" },
  PARTIAL: { label: "پرداخت جزئی", className: "bg-amber-50 text-amber-700" },
  PAID: { label: "پرداخت‌شده", className: "bg-emerald-50 text-emerald-700" },
};

function bigintOrZero(value: string | null | undefined): bigint {
  try {
    return BigInt(value ?? "0");
  } catch {
    return 0n;
  }
}

function isNegativeAmount(value: string): boolean {
  return bigintOrZero(value) < 0n;
}

export default function FinancePage() {
  const [period, setPeriod] = useState<FinancePeriodValue>("30");
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [expensesLoading, setExpensesLoading] = useState(true);
  const [expensesError, setExpensesError] = useState<string | null>(null);

  const [refreshTick, setRefreshTick] = useState(0);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [formModal, setFormModal] = useState<{
    expense: Expense | null;
  } | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ expense: Expense } | null>(
    null,
  );

  const requestIdRef = useRef(0);

  useEffect(() => {
    const requestId = ++requestIdRef.current;
    const summaryParams = new URLSearchParams({ days: period });

    fetch(`/api/finance/summary?${summaryParams.toString()}`, {
      cache: "no-store",
    })
      .then(async (response) => ({
        response,
        data: (await response.json().catch(() => null)) as
          | (FinanceSummary & { error?: string })
          | null,
      }))
      .then(({ response, data }) => {
        if (requestId !== requestIdRef.current) return;

        if (!response.ok || !data || !data.period) {
          setSummaryError(
            data?.error ?? "دریافت خلاصه مالی با خطا مواجه شد.",
          );
          setExpenses([]);
          setSummaryLoading(false);
          setExpensesLoading(false);
          return;
        }

        setSummary(data);
        setSummaryError(null);
        setSummaryLoading(false);

        const expenseParams = new URLSearchParams();
        if (data.period.from) expenseParams.set("from", data.period.from);
        if (data.period.to) expenseParams.set("to", data.period.to);
        const expenseQuery = expenseParams.toString();

        fetch(`/api/expenses${expenseQuery ? `?${expenseQuery}` : ""}`, {
          cache: "no-store",
        })
          .then(async (expenseResponse) => ({
            expenseResponse,
            expenseData: (await expenseResponse.json().catch(() => null)) as {
              expenses?: Expense[];
              error?: string;
            } | null,
          }))
          .then(({ expenseResponse, expenseData }) => {
            if (requestId !== requestIdRef.current) return;

            if (!expenseResponse.ok) {
              setExpensesError(
                expenseData?.error ?? "دریافت فهرست هزینه‌ها با خطا مواجه شد.",
              );
              setExpensesLoading(false);
              return;
            }

            setExpenses(expenseData?.expenses ?? []);
            setExpensesError(null);
            setExpensesLoading(false);
          })
          .catch(() => {
            if (requestId !== requestIdRef.current) return;
            setExpensesError(
              "ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.",
            );
            setExpensesLoading(false);
          });
      })
      .catch(() => {
        if (requestId !== requestIdRef.current) return;
        setSummaryError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
        setSummaryLoading(false);
        setExpensesLoading(false);
      });
  }, [period, refreshTick]);

  function reloadFinance() {
    setSummaryLoading(true);
    setExpensesLoading(true);
    setRefreshTick((tick) => tick + 1);
  }

  function handlePeriodChange(next: FinancePeriodValue) {
    if (next === period) return;
    setSummaryLoading(true);
    setExpensesLoading(true);
    setPeriod(next);
  }

  function handleSaved(message: string) {
    setFormModal(null);
    setToast({ message, tone: "success" });
    setSummaryLoading(true);
    setExpensesLoading(true);
    setRefreshTick((tick) => tick + 1);
  }

  function handleDeleted(message: string) {
    setDeleteModal(null);
    setToast({ message, tone: "success" });
    setSummaryLoading(true);
    setExpensesLoading(true);
    setRefreshTick((tick) => tick + 1);
  }

  const netProfitNegative = summary ? isNegativeAmount(summary.netProfit) : false;
  const grossProfitNegative = summary
    ? isNegativeAmount(summary.grossProfit)
    : false;
  const totalExpensesForBars = summary
    ? bigintOrZero(summary.totalExpenses)
    : 0n;

  return (
    <div>
      <PageHeader
        title="مالی و هزینه‌ها"
        description="محاسبه سود بر پایه اسنپ‌شات قیمت فروش و بهای تمام‌شده اقلام سفارش، ثبت هزینه‌های فروشگاه و پیگیری مطالبات پرداخت‌نشده."
        actions={
          <button
            type="button"
            onClick={reloadFinance}
            disabled={summaryLoading}
            className={btnSecondary}
          >
            {summaryLoading ? "در حال بروزرسانی..." : "بروزرسانی"}
          </button>
        }
      />

      <section className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-sm font-bold text-slate-800">بازه زمانی گزارش</h2>
          <p className="mt-1 text-xs text-slate-500">
            سفارش‌های لغوشده در محاسبه درآمد و سود لحاظ نمی‌شوند.
          </p>
        </div>
        <div
          className="inline-flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1"
          role="group"
          aria-label="انتخاب بازه زمانی"
        >
          {periodOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => handlePeriodChange(option.value)}
              aria-pressed={period === option.value}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                period === option.value
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-white hover:text-slate-900"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>

      {summaryLoading && !summary ? (
        <LoadingState label="در حال محاسبه خلاصه مالی..." />
      ) : summaryError ? (
        <div className="space-y-3">
          <ErrorBanner message={summaryError} />
          <button type="button" onClick={reloadFinance} className={btnSecondary}>
            تلاش دوباره
          </button>
        </div>
      ) : summary ? (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-900 bg-slate-900 px-4 py-3 text-xs leading-6 text-slate-100">
            <span className="font-semibold text-white">فرمول محاسبه:</span>{" "}
            سود خالص = درآمد فروش − بهای تمام‌شده کالا (COGS اسنپ‌شات‌شده) − سایر
            هزینه‌ها
          </div>

          <section
            className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${
              summaryLoading ? "opacity-60" : ""
            }`}
            aria-label="شاخص‌های کلیدی مالی"
          >
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-500">درآمد فروش</p>
              <p className="mt-2 text-lg font-extrabold text-slate-900">
                {formatToman(summary.grossSales)}
              </p>
              <p className="mt-1.5 text-[11px] leading-5 text-slate-400">
                جمع فروش اقلام پس از کسر تخفیف سفارش‌ها (بدون هزینه ارسال)
              </p>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-500">
                هزینه ارسال دریافتی
              </p>
              <p className="mt-2 text-lg font-extrabold text-slate-900">
                {formatToman(summary.shippingCollected)}
              </p>
              <p className="mt-1.5 text-[11px] leading-5 text-slate-400">
                جمع هزینه ارسال دریافت‌شده از مشتریان در بازه انتخابی
              </p>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-500">
                بهای تمام‌شده کالا (COGS)
              </p>
              <p className="mt-2 text-lg font-extrabold text-slate-900">
                {formatToman(summary.cogs)}
              </p>
              <p className="mt-1.5 text-[11px] leading-5 text-slate-400">
                بر پایه بهای خرید ثبت‌شده در لحظه ثبت هر سفارش؛ تغییر قیمت خرید
                بعدی روی سفارش‌های قبلی اثری ندارد.
              </p>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-500">سود ناخالص</p>
              <p
                className={`mt-2 text-lg font-extrabold ${
                  grossProfitNegative ? "text-red-600" : "text-emerald-700"
                }`}
              >
                {formatToman(summary.grossProfit)}
              </p>
              <p className="mt-1.5 text-[11px] leading-5 text-slate-400">
                درآمد فروش منهای بهای تمام‌شده کالا (COGS)
              </p>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-500">
                سایر هزینه‌ها
              </p>
              <p className="mt-2 text-lg font-extrabold text-slate-900">
                {formatToman(summary.totalExpenses)}
              </p>
              <p className="mt-1.5 text-[11px] leading-5 text-slate-400">
                جمع هزینه‌های ثبت‌شده فروشگاه در بازه انتخابی
              </p>
            </article>
            <article
              className={`rounded-2xl border p-4 shadow-sm ${
                netProfitNegative
                  ? "border-red-200 bg-red-50"
                  : "border-emerald-200 bg-emerald-50"
              }`}
            >
              <p
                className={`text-xs font-medium ${
                  netProfitNegative ? "text-red-700" : "text-emerald-700"
                }`}
              >
                سود خالص
              </p>
              <p
                className={`mt-2 text-lg font-extrabold ${
                  netProfitNegative ? "text-red-700" : "text-emerald-800"
                }`}
              >
                {formatToman(summary.netProfit)}
              </p>
              <p
                className={`mt-1.5 text-[11px] leading-5 ${
                  netProfitNegative ? "text-red-600" : "text-emerald-600"
                }`}
              >
                {netProfitNegative
                  ? "در این بازه، هزینه‌ها از سود ناخالص بیشتر بوده و فروشگاه زیان‌ده است."
                  : "سود ناخالص منهای سایر هزینه‌ها در بازه انتخابی"}
              </p>
            </article>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-800">
                  مطالبات و وضعیت دریافت وجه
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  تفکیک مبالغ دریافت‌شده و مانده مطالبات سفارش‌های غیرلغوشده در
                  بازه انتخابی.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                <p className="text-xs font-medium text-emerald-700">
                  دریافت‌شده از مشتریان
                </p>
                <p className="mt-1 text-base font-bold text-emerald-800">
                  {formatToman(summary.paidTotal)}
                </p>
              </div>
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
                <p className="text-xs font-medium text-red-700">
                  مطالبات پرداخت‌نشده
                </p>
                <p className="mt-1 text-base font-bold text-red-800">
                  {formatToman(summary.unpaidTotal)}
                </p>
              </div>
            </div>

            {summary.receivables.length === 0 ? (
              <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-5 text-center text-xs text-slate-500">
                در این بازه، سفارش پرداخت‌نشده یا نیمه‌پرداخت‌شده غیرلغوشده‌ای
                وجود ندارد؛ همه مطالبات تسویه شده‌اند.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[720px] text-right text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">شماره سفارش</th>
                      <th className="px-3 py-2.5 font-medium">مشتری</th>
                      <th className="px-3 py-2.5 font-medium">وضعیت پرداخت</th>
                      <th className="px-3 py-2.5 font-medium">مبلغ کل</th>
                      <th className="px-3 py-2.5 font-medium">پرداخت‌شده</th>
                      <th className="px-3 py-2.5 font-medium">مانده مطالبه</th>
                      <th className="px-3 py-2.5 font-medium">تاریخ ثبت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.receivables.map((receivable) => {
                      const meta = paymentLabels[receivable.paymentStatus];
                      return (
                        <tr key={receivable.id}>
                          <td
                            className="whitespace-nowrap px-3 py-2.5 font-mono font-semibold text-slate-800"
                            dir="ltr"
                          >
                            {receivable.orderNumber}
                          </td>
                          <td className="px-3 py-2.5">
                            <p className="font-medium text-slate-700">
                              {receivable.customer.fullName}
                            </p>
                            {receivable.customer.phone ? (
                              <p
                                className="mt-0.5 text-[11px] text-slate-400"
                                dir="ltr"
                              >
                                {receivable.customer.phone}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-3 py-2.5">
                            <span
                              className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                meta?.className ??
                                "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {meta?.label ?? receivable.paymentStatus}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-slate-700">
                            {formatToman(receivable.totalAmount)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-emerald-700">
                            {formatToman(receivable.paidAmount)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 font-semibold text-red-700">
                            {formatToman(receivable.remaining)}
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-slate-500">
                            {formatFaDate(receivable.createdAt)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-800">
                    تفکیک هزینه‌ها بر اساس دسته
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    جمع هزینه‌های دوره:{" "}
                    <span className="font-semibold text-slate-700">
                      {formatToman(summary.totalExpenses)}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setFormModal({ expense: null })}
                  className={btnPrimary}
                >
                  + ثبت هزینه جدید
                </button>
              </div>

              {summary.categoryBreakdown.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-300 px-4 py-5 text-center text-xs text-slate-500">
                  در بازه انتخابی هزینه‌ای ثبت نشده است. با دکمه «ثبت هزینه
                  جدید» هزینه‌های فروشگاه را اضافه کنید تا از سود ناخالص کسر
                  شوند.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {summary.categoryBreakdown.map((item) => {
                    const itemTotal = bigintOrZero(item.total);
                    const percent =
                      totalExpensesForBars > 0n
                        ? Number((itemTotal * 1000n) / totalExpensesForBars) / 10
                        : 0;

                    return (
                      <div
                        key={item.category}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-800">
                            {expenseCategoryLabels[
                              item.category as ExpenseCategory
                            ] ?? item.category}
                          </span>
                          <span className="text-slate-500">
                            {formatFaNumber(item.count)} مورد
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm font-bold text-slate-900">
                          {formatToman(item.total)}
                        </p>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-slate-700"
                            style={{ width: `${Math.min(100, percent)}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[10px] text-slate-500">
                          {formatFaNumber(percent)}٪ از کل هزینه‌های دوره
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-800">
                  فهرست هزینه‌های دوره
                </h2>
                <span className="text-xs text-slate-500">
                  {formatFaNumber(expenses.length)} هزینه
                </span>
              </div>

              {expensesLoading ? (
                <LoadingState label="در حال بارگذاری هزینه‌ها..." />
              ) : expensesError ? (
                <div className="space-y-3">
                  <ErrorBanner message={expensesError} />
                  <button
                    type="button"
                    onClick={reloadFinance}
                    className={btnSecondary}
                  >
                    تلاش دوباره
                  </button>
                </div>
              ) : expenses.length === 0 ? (
                <EmptyState
                  icon="💸"
                  title="هزینه‌ای در این بازه ثبت نشده است"
                  description="هزینه‌های ثابت و متغیر فروشگاه مانند اجاره، حقوق، تبلیغات و بسته‌بندی را ثبت کنید تا در محاسبه سود خالص منظور شوند."
                  action={
                    <button
                      type="button"
                      onClick={() => setFormModal({ expense: null })}
                      className={btnPrimary}
                    >
                      + ثبت هزینه جدید
                    </button>
                  }
                />
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <table className="w-full min-w-[820px] text-right text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-medium">تاریخ هزینه</th>
                        <th className="px-4 py-3 font-medium">عنوان</th>
                        <th className="px-4 py-3 font-medium">دسته</th>
                        <th className="px-4 py-3 font-medium">مبلغ</th>
                        <th className="px-4 py-3 font-medium">توضیحات</th>
                        <th className="px-4 py-3 font-medium">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {expenses.map((expense) => (
                        <tr key={expense.id} className="align-top">
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                            {formatFaDate(expense.incurredAt)}
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-slate-800">
                            {expense.title}
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-block whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                              {expenseCategoryLabels[expense.category] ??
                                expense.category}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs font-bold text-slate-900">
                            {formatToman(expense.amount)}
                          </td>
                          <td className="max-w-[240px] px-4 py-3 text-xs leading-6 text-slate-500">
                            {expense.notes || "—"}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setFormModal({ expense })}
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                              >
                                ویرایش
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteModal({ expense })}
                                className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 transition hover:bg-red-50"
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
              )}
            </div>
          </section>
        </div>
      ) : null}

      {formModal ? (
        <ExpenseFormModal
          key={formModal.expense?.id ?? "new-expense"}
          expense={formModal.expense}
          onClose={() => setFormModal(null)}
          onSaved={handleSaved}
        />
      ) : null}

      {deleteModal ? (
        <DeleteExpenseModal
          expense={deleteModal.expense}
          onClose={() => setDeleteModal(null)}
          onDeleted={handleDeleted}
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
