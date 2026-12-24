"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: formData.get("fullName"),
          email: formData.get("email"),
          password: formData.get("password"),
          shopName: formData.get("shopName"),
          businessType: formData.get("businessType") || undefined,
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;

      if (!response.ok) {
        setError(
          data?.error ?? "ثبت‌نام با خطا مواجه شد. لطفاً دوباره تلاش کنید.",
        );
        return;
      }

      router.replace("/products");
      router.refresh();
    } catch {
      setError("ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const inputClassName =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10";

  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 text-right">
          <h1 className="mb-2 text-2xl font-bold text-slate-900">
            ساخت فروشگاه جدید
          </h1>
          <p className="text-sm leading-6 text-slate-500">
            در چند لحظه فروشگاه خود را در مدیرفروش راه‌اندازی کنید.
          </p>
        </div>

        <form className="space-y-4" onSubmit={handleSubmit} noValidate>
          <div>
            <label
              htmlFor="fullName"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              نام و نام خانوادگی
            </label>
            <input
              id="fullName"
              name="fullName"
              type="text"
              autoComplete="name"
              required
              className={inputClassName}
            />
          </div>

          <div>
            <label
              htmlFor="shopName"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              نام فروشگاه
            </label>
            <input
              id="shopName"
              name="shopName"
              type="text"
              required
              className={inputClassName}
            />
          </div>

          <div>
            <label
              htmlFor="businessType"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              نوع کسب‌وکار{" "}
              <span className="font-normal text-slate-400">(اختیاری)</span>
            </label>
            <input
              id="businessType"
              name="businessType"
              type="text"
              placeholder="مثلاً دیجیتال یا پوشاک"
              className={inputClassName}
            />
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              ایمیل
            </label>
            <input
              id="email"
              name="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              required
              className={`${inputClassName} text-left`}
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              رمز عبور
            </label>
            <input
              id="password"
              name="password"
              type="password"
              dir="ltr"
              autoComplete="new-password"
              minLength={8}
              required
              className={`${inputClassName} text-left`}
            />
            <p className="mt-1.5 text-xs text-slate-500">
              حداقل ۸ نویسه
            </p>
          </div>

          {error ? (
            <p
              role="alert"
              className="rounded-lg bg-red-50 px-3 py-2 text-sm leading-6 text-red-700"
            >
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "در حال ایجاد فروشگاه..." : "ثبت‌نام و ورود"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          قبلاً ثبت‌نام کرده‌اید؟{" "}
          <Link
            href="/login"
            className="font-medium text-slate-900 underline-offset-4 hover:underline"
          >
            ورود به حساب
          </Link>
        </p>
      </section>
    </main>
  );
}
