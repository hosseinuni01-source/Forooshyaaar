"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";
import LogoutButton from "@/components/LogoutButton";

type NavItem = {
  href?: string;
  label: string;
  description: string;
  icon: string;
  upcoming?: boolean;
};

const navItems: NavItem[] = [
  {
    href: "/products",
    label: "محصولات و موجودی",
    description: "کالاها، واریانت‌ها و گردش انبار",
    icon: "📦",
  },
  {
    href: "/customers",
    label: "مشتریان",
    description: "اطلاعات تماس و سابقه خرید",
    icon: "👥",
  },
  {
    href: "/suppliers",
    label: "تأمین‌کنندگان و خرید",
    description: "تأمین‌کنندگان و سفارش‌های خرید",
    icon: "🚚",
  },
  {
    href: "/orders",
    label: "سفارش‌ها",
    description: "ثبت و پیگیری سفارش‌ها و شبیه‌ساز وب‌هوک",
    icon: "🧾",
  },
  {
    href: "/finance",
    label: "مالی و هزینه‌ها",
    description: "سود، زیان، مطالبات و هزینه‌های فروشگاه",
    icon: "💳",
  },
  {
    label: "داشبورد فروش",
    description: "نمای کلی فروش و روند رشد",
    icon: "📊",
    upcoming: true,
  },
  {
    label: "تحلیل و پیشنهاد خرید",
    description: "پیش‌بینی فروش و سفارش مجدد",
    icon: "🔁",
    upcoming: true,
  },
  {
    label: "وب‌هوک و تنظیمات",
    description: "اتصال فروشگاه و پلن اشتراک",
    icon: "⚙️",
    upcoming: true,
  },
];

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav className="space-y-1">
      {navItems.map((item) => {
        if (item.upcoming || !item.href) {
          return (
            <div
              key={item.label}
              className="flex items-start gap-3 rounded-xl px-3 py-2.5 text-slate-400"
              aria-disabled="true"
            >
              <span className="text-lg leading-6" aria-hidden="true">
                {item.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">{item.label}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                    به‌زودی
                  </span>
                </span>
                <span className="mt-0.5 block text-xs leading-5 text-slate-400">
                  {item.description}
                </span>
              </span>
            </div>
          );
        }

        const isActive =
          pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? "page" : undefined}
            className={`flex items-start gap-3 rounded-xl px-3 py-2.5 transition ${
              isActive
                ? "bg-slate-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="text-lg leading-6" aria-hidden="true">
              {item.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium">{item.label}</span>
              <span
                className={`mt-0.5 block text-xs leading-5 ${
                  isActive ? "text-slate-300" : "text-slate-400"
                }`}
              >
                {item.description}
              </span>
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

export default function AppShell({
  shop,
  user,
  children,
}: {
  shop: { name: string; planTier: "FREE" | "PRO" };
  user: { fullName: string; email: string };
  children: ReactNode;
}) {
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const planBadge =
    shop.planTier === "PRO" ? (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
        PRO
      </span>
    ) : (
      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
        FREE
      </span>
    );

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-200 px-4 py-5">
        <Link href="/products" className="block text-right">
          <span className="text-lg font-extrabold text-slate-900">مدیرفروش</span>
          <span className="mt-0.5 block text-xs text-slate-500">
            پلتفرم مدیریت فروش چندفروشگاهی
          </span>
        </Link>

        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-sm font-semibold text-slate-800">
              {shop.name}
            </span>
            {planBadge}
          </div>
          <p className="mt-1 truncate text-xs text-slate-500" title={user.email}>
            {user.fullName}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4">
        <NavLinks onNavigate={() => setIsDrawerOpen(false)} />
      </div>

      <div className="border-t border-slate-200 p-3">
        <LogoutButton className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-60" />
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-1 bg-slate-50" dir="rtl">
      <aside className="hidden w-72 shrink-0 border-l border-slate-200 bg-white lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {isDrawerOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="بستن منو"
            onClick={() => setIsDrawerOpen(false)}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <aside className="absolute inset-y-0 right-0 w-80 max-w-[85vw] bg-white shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-label="باز کردن منو"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
            </svg>
          </button>
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-semibold text-slate-800">
              {shop.name}
            </span>
            {planBadge}
          </div>
          <span className="text-sm font-extrabold text-slate-900">مدیرفروش</span>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
