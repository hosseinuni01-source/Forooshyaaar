"use client";

import { useState, type FormEvent } from "react";
import Modal from "@/components/Modal";
import {
  btnDanger,
  btnPrimary,
  btnSecondary,
  ErrorBanner,
  formatFaDate,
  inputClass,
  labelClass,
} from "@/components/ui";
import {
  expenseCategories,
  expenseCategoryLabels,
  type Expense,
  type ExpenseCategory,
} from "@/components/finance/finance-types";
import { formatToman, parseTomanBigInt } from "@/lib/domain/money";

function toDateInputValue(value: string | null): string {
  if (!value) {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function ExpenseFormModal({
  expense,
  onClose,
  onSaved,
}: {
  expense: Expense | null;
  onClose: () => void;
  onSaved: (message: string) => void | Promise<void>;
}) {
  const isEdit = expense !== null;

  const [category, setCategory] = useState<ExpenseCategory>(
    expense?.category ?? "OTHER",
  );
  const [title, setTitle] = useState(expense?.title ?? "");
  const [amount, setAmount] = useState(expense?.amount ?? "");
  const [incurredAt, setIncurredAt] = useState(
    toDateInputValue(expense?.incurredAt ?? null),
  );
  const [notes, setNotes] = useState(expense?.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (title.trim().length < 2) {
      setError("عنوان هزینه باید حداقل ۲ نویسه باشد.");
      return;
    }

    try {
      parseTomanBigInt(amount, { allowZero: false });
    } catch (parseError) {
      setError(
        parseError instanceof Error && parseError.message
          ? parseError.message
          : "مبلغ هزینه باید عدد صحیح و بزرگ‌تر از صفر به تومان باشد.",
      );
      return;
    }

    if (!incurredAt.trim()) {
      setError("تاریخ هزینه را انتخاب کنید.");
      return;
    }

    const payload = {
      category,
      title: title.trim(),
      amount: amount.trim(),
      incurredAt: incurredAt.trim(),
      notes: notes.trim() ? notes.trim() : null,
    };

    setIsSubmitting(true);

    try {
      const response = await fetch(
        isEdit ? `/api/expenses/${expense.id}` : "/api/expenses",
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
        setError(data?.error ?? "ذخیره هزینه با خطا مواجه شد.");
        return;
      }

      await onSaved(
        isEdit
          ? "هزینه با موفقیت ویرایش شد."
          : "هزینه جدید با موفقیت ثبت شد.",
      );
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal
      title={isEdit ? "ویرایش هزینه" : "ثبت هزینه جدید"}
      subtitle="هزینه‌های ثبت‌شده از سود ناخالص کسر می‌شوند و در محاسبه سود خالص دوره لحاظ می‌گردند."
      onClose={onClose}
      size="md"
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="expense-category" className={labelClass}>
              دسته هزینه *
            </label>
            <select
              id="expense-category"
              value={category}
              onChange={(event) =>
                setCategory(event.target.value as ExpenseCategory)
              }
              className={inputClass}
            >
              {expenseCategories.map((option) => (
                <option key={option} value={option}>
                  {expenseCategoryLabels[option]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="expense-incurred-at" className={labelClass}>
              تاریخ هزینه *
            </label>
            <input
              id="expense-incurred-at"
              type="date"
              value={incurredAt}
              onChange={(event) => setIncurredAt(event.target.value)}
              dir="ltr"
              className={`${inputClass} text-left`}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="expense-title" className={labelClass}>
              عنوان هزینه *
            </label>
            <input
              id="expense-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              className={inputClass}
              placeholder="مثلاً اجاره انبار مهرماه"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="expense-amount" className={labelClass}>
              مبلغ هزینه (تومان) *
            </label>
            <input
              id="expense-amount"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              inputMode="numeric"
              dir="ltr"
              className={`${inputClass} text-left`}
              placeholder="مثلاً 500000"
            />
            {amount.trim() ? (
              <p className="mt-1.5 text-[11px] text-slate-500">
                مبلغ نمایشی:{" "}
                {(() => {
                  try {
                    return formatToman(
                      parseTomanBigInt(amount, { allowZero: false }),
                    );
                  } catch {
                    return "نامعتبر";
                  }
                })()}
              </p>
            ) : null}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="expense-notes" className={labelClass}>
              توضیحات
            </label>
            <textarea
              id="expense-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={2}
              className={inputClass}
              placeholder="اختیاری"
            />
          </div>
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
                : "ثبت هزینه"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function DeleteExpenseModal({
  expense,
  onClose,
  onDeleted,
}: {
  expense: Expense;
  onClose: () => void;
  onDeleted: (message: string) => void | Promise<void>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleDelete() {
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/expenses/${expense.id}`, {
        method: "DELETE",
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        message?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "حذف هزینه با خطا مواجه شد.");
        return;
      }

      await onDeleted(data?.message ?? "هزینه با موفقیت حذف شد.");
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal title="حذف هزینه" onClose={onClose} size="sm">
      <div className="space-y-4">
        <p className="text-sm leading-7 text-slate-600">
          آیا از حذف هزینه «
          <span className="font-semibold text-slate-900">{expense.title}</span>»
          در دسته {expenseCategoryLabels[expense.category]} به مبلغ{" "}
          {formatToman(expense.amount)} برای تاریخ{" "}
          {formatFaDate(expense.incurredAt)} مطمئن هستید؟ این عملیات غیرقابل
          بازگشت است و سود خالص دوره را تغییر می‌دهد.
        </p>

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
            {isSubmitting ? "در حال حذف..." : "تأیید حذف هزینه"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
