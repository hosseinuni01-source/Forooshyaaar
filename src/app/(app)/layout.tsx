import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import AppShell from "@/components/AppShell";
import LogoutButton from "@/components/LogoutButton";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeShopSelect, safeUserSelect } from "@/lib/safe-selects";

export const dynamic = "force-dynamic";

function AccessNotice({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex min-h-screen flex-1 items-center justify-center bg-slate-50 px-4 py-16">
      <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-right shadow-sm">
        <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-2xl">
          🔐
        </div>
        <h1 className="mb-2 text-xl font-bold text-slate-900">{title}</h1>
        <p className="mb-6 text-sm leading-7 text-slate-600">{description}</p>
        <div className="flex flex-wrap items-center gap-3">
          <LogoutButton />
        </div>
      </section>
    </div>
  );
}

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      ...safeUserSelect,
      shop: { select: safeShopSelect },
    },
  });

  if (!user) {
    redirect("/login");
  }

  if (user.role === "SUPER_ADMIN") {
    return (
      <AccessNotice
        title="پنل مدیر کل در فاز بعدی فعال می‌شود"
        description="شما با نقش مدیر کل وارد شده‌اید. مدیریت فروشگاه‌ها و اشتراک‌ها در فاز ۴ تکمیل خواهد شد. تا آن زمان می‌توانید از حساب خود خارج شوید."
      />
    );
  }

  if (!user.shop || user.shopId !== session.shopId) {
    return (
      <AccessNotice
        title="فروشگاهی به این حساب متصل نیست"
        description="برای استفاده از پنل مدیریت فروشگاه، لطفاً با حساب مالک فروشگاه وارد شوید یا فروشگاه جدیدی ثبت‌نام کنید."
      />
    );
  }

  if (user.shop.status !== "ACTIVE") {
    return (
      <AccessNotice
        title="فروشگاه تعلیق شده است"
        description="دسترسی به پنل فروشگاه برای شما غیرفعال است. برای پیگیری با پشتیبانی مدیرفروش تماس بگیرید."
      />
    );
  }

  return (
    <AppShell
      shop={{ name: user.shop.name, planTier: user.shop.planTier }}
      user={{ fullName: user.fullName, email: user.email }}
    >
      {children}
    </AppShell>
  );
}
