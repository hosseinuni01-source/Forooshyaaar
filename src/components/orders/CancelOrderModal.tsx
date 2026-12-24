"use client";

import { useState } from "react";
import Modal from "@/components/Modal";
import {
  btnDanger,
  btnSecondary,
  ErrorBanner,
} from "@/components/ui";
import { formatToman } from "@/lib/domain/money";
import {
  toNonNegativeBigInt,
  type CancellableOrder,
} from "@/components/orders/order-types";

export default function CancelOrderModal({
  order,
  onClose,
  onCancelled,
}: {
  order: CancellableOrder;
  onClose: () => void;
  onCancelled: (message: string) => void | Promise<void>;
}) {
  const paidAmount = toNonNegativeBigInt(order.paidAmount);
  const canRefund = paidAmount > 0n && order.paymentStatus !== "REFUNDED";

  const [markRefunded, setMarkRefunded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleCancel() {
    setError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch(`/api/orders/${order.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          markRefunded: canRefund && markRefunded,
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        error?: string;
        message?: string;
      } | null;

      if (!response.ok) {
        setError(data?.error ?? "لغو سفارش با خطا مواجه شد.");
        return;
      }

      await onCancelled(
        data?.message ?? "سفارش لغو شد و موجودی کالاها به انبار بازگشت.",
      );
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal title="لغو سفارش و بازگشت موجودی" onClose={onClose} size="sm">
      <div className="space-y-4">
        <p className="text-sm leading-7 text-slate-600">
          آیا از لغو سفارش{" "}
          <span className="font-mono font-semibold text-slate-900" dir="ltr">
            {order.orderNumber}
          </span>{" "}
          برای مشتری «
          <span className="font-semibold text-slate-900">
            {order.customer.fullName}
          </span>
          » با مبلغ کل {formatToman(order.totalAmount)} مطمئن هستید؟
        </p>

        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-6 text-amber-800">
          با تأیید این عملیات، وضعیت سفارش «لغوشده» می‌شود، موجودی همه اقلام به
          انبار بازمی‌گردد و گردش «بازگشت لغو سفارش» ثبت می‌شود. این عملیات
          غیرقابل بازگشت است و سفارش لغوشده قابل ویرایش یا لغو مجدد نیست.
        </div>

        {canRefund ? (
          <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-700">
            <input
              type="checkbox"
              checked={markRefunded}
              onChange={(event) => setMarkRefunded(event.target.checked)}
              className="mt-1 h-4 w-4 accent-slate-900"
            />
            <span>
              مبلغ پرداختی ({formatToman(order.paidAmount)}) به مشتری بازگردانده
              شد؛ وضعیت پرداخت «بازپرداخت‌شده» ثبت شود.
            </span>
          </label>
        ) : null}

        {error ? <ErrorBanner message={error} /> : null}

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" onClick={onClose} className={btnSecondary}>
            انصراف
          </button>
          <button
            type="button"
            onClick={() => void handleCancel()}
            disabled={isSubmitting}
            className={btnDanger}
          >
            {isSubmitting ? "در حال لغو سفارش..." : "تأیید لغو و بازگشت موجودی"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
