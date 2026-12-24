# مدیرفروش (ModirForoosh)

پلتفرم مدیریت یکپارچه فروش چندفروشگاهی (Modular Monolith) — Next.js App Router، TypeScript، Tailwind CSS، Prisma 7 و PostgreSQL.

## قابلیت‌های فعلی (فاز ۰ و ۱)

- اسکلت RTL فارسی با فونت Vazirmatn
- اسکیمای چندمستأجری Prisma با `shopId` روی تمام مدل‌های کسب‌وکار
- احراز هویت نشست‌محور با کوکی امضاشده HttpOnly (`SESSION_SECRET`)
- مسیرهای ثبت‌نام، ورود، خروج و دریافت کاربر جاری
- صفحات `/login` و `/register`
- اسکریپت seed تکرارپذیر برای دو فروشگاه نمونه

## راه‌اندازی

1. کپی فایل محیطی:
   ```bash
   cp .env.example .env
   ```
2. اجرای PostgreSQL لوکال:
   ```bash
   docker compose up -d
   ```
3. نصب وابستگی‌ها و تولید Prisma Client:
   ```bash
   npm install
   npx prisma generate
   ```
4. اجرای migration و داده‌های نمونه:
   ```bash
   npx prisma migrate dev
   npm run db:seed
   ```
5. اجرای محیط توسعه:
   ```bash
   npm run dev
   ```

## حساب‌های نمونه (Seed)

رمز عبور مدیر کل از متغیرهای محیطی `SUPER_ADMIN_EMAIL` و `SUPER_ADMIN_PASSWORD` خوانده می‌شود و در مخزن ذخیره نمی‌شود.

| نقش | ایمیل | رمز عبور |
| --- | --- | --- |
| مدیر کل | مقدار `SUPER_ADMIN_EMAIL` در `.env` | مقدار `SUPER_ADMIN_PASSWORD` در `.env` |
| مالک «تک‌شاپ پارسیان» (FREE) | `owner@parsian.demo` | `Demo@12345` (یا `DEMO_OWNER_PASSWORD`) |
| مالک «استودیو مد آوین» (PRO) | `owner@avin.demo` | `Demo@12345` (یا `DEMO_OWNER_PASSWORD`) |

> رمزهای بالا صرفاً نمونه توسعه هستند؛ در محیط عملیاتی مقادیر واقعی را در `.env` قرار دهید.

## مسیرها

- `GET /api/health` — بررسی اتصال دیتابیس
- `POST /api/auth/register` — ثبت فروشگاه و مالک جدید
- `POST /api/auth/login` — ورود
- `POST /api/auth/logout` — خروج
- `GET /api/auth/me` — کاربر و فروشگاه جاری

## اسکریپت‌ها

- `npm run dev` — اجرای محیط توسعه
- `npm run lint` — بررسی ESLint
- `npm run typecheck` — بررسی نوع‌ها با TypeScript
- `npm run build` — ساخت نسخه تولید
- `npm run db:seed` — اجرای seed تکرارپذیر
