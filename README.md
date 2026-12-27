# مدیرفروش (ModirForoosh)

[![CI](https://github.com/hosseinuni01-source/Forooshyaaar/actions/workflows/ci.yml/badge.svg)](https://github.com/hosseinuni01-source/Forooshyaaar/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

پلتفرم مدیریت یکپارچه فروش چندفروشگاهی (Modular Monolith) — Next.js App Router، TypeScript، Tailwind CSS، Prisma 7 و PostgreSQL.

## قابلیت‌های فعلی (فاز ۰ تا ۳)

- اسکلت RTL فارسی با فونت Vazirmatn
- اسکیمای چندمستأجری Prisma با `shopId` روی تمام مدل‌های کسب‌وکار
- احراز هویت نشست‌محور با کوکی امضاشده HttpOnly (`SESSION_SECRET`)
- مسیرهای ثبت‌نام، ورود، خروج و دریافت کاربر جاری
- صفحات `/login` و `/register`
- اسکریپت seed تکرارپذیر برای دو فروشگاه نمونه
- هسته دامنه خالص (مالی، سفارش مجدد، میانگین موزون قیمت خرید، سهمیه پلن‌ها)
- دفتر انبار اتمیک با جلوگیری از موجودی منفی و دریافت اتمیک سفارش خرید
- پنل مدیریت فروشگاه با صفحات `/products`، `/customers`، `/suppliers`، `/orders` و `/finance`
- موتور سفارش اتمیک چندقلمی با اسنپ‌شات قیمت فروش/بهای تمام‌شده، کسر اتمیک موجودی و لغو با بازگشت یک‌باره موجودی
- سهمیه ماهانه سفارش در پلن رایگان و سود نامحدود در پلن حرفه‌ای
- خلاصه مالی بر پایه COGS اسنپ‌شات‌شده، مدیریت هزینه‌ها، تفکیک دسته‌ها و مطالبات پرداخت‌نشده
- آداپتور وب‌هوک با توکن `X-Webhook-Token` (فقط هش SHA-256 ذخیره می‌شود)، Idempotency رویدادها و همگام‌سازی موجودی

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
- `GET/POST /api/categories` — دسته‌بندی محصولات
- `GET/POST /api/products`، `GET/PATCH/DELETE /api/products/[id]` — مدیریت محصولات
- `POST /api/products/[id]/variants`، `PATCH /api/variants/[id]` — مدیریت واریانت‌ها
- `POST /api/variants/[id]/adjust-stock`، `GET /api/variants/[id]/movements` — اصلاح موجودی و گردش انبار
- `GET/POST /api/customers`، `GET/PATCH/DELETE /api/customers/[id]` — مدیریت مشتریان
- `GET/POST /api/suppliers`، `GET/PATCH/DELETE /api/suppliers/[id]` — مدیریت تأمین‌کنندگان
- `GET/POST /api/purchase-orders`، `GET /api/purchase-orders/[id]` — سفارش‌های خرید
- `POST /api/purchase-orders/[id]/receive`، `POST /api/purchase-orders/[id]/cancel` — دریافت/لغو سفارش خرید
- `GET/POST /api/orders`، `GET/PATCH /api/orders/[id]`، `POST /api/orders/[id]/cancel` — موتور سفارش، سهمیه ماهانه و لغو با بازگشت موجودی
- `GET /api/finance/summary` — خلاصه سود/زیان، COGS اسنپ‌شات‌شده، مطالبات و تفکیک هزینه‌ها
- `GET/POST /api/expenses`، `PATCH/DELETE /api/expenses/[id]` — مدیریت هزینه‌ها
- `GET /api/integrations/webhook/config`، `POST /api/integrations/webhook/rotate-token` — تنظیمات و چرخش توکن وب‌هوک
- `POST /api/integrations/webhook`، `GET /api/integrations/inventory` — دریافت سفارش همگام‌شده و موجودی با احراز هویت توکن وب‌هوک
- `GET /api/integrations/webhook/events`، `POST /api/integrations/webhook/simulate` — گزارش رویدادها و شبیه‌ساز وب‌هوک

### صفحات پنل فروشگاه

- `/products` — محصولات، واریانت‌ها، ویژگی‌های پویا، اصلاح موجودی و گردش انبار
- `/customers` — مشتریان و سابقه خرید
- `/suppliers` — تأمین‌کنندگان و سفارش‌های خرید
- `/orders` — ثبت و پیگیری سفارش‌ها، سهمیه ماهانه و شبیه‌ساز وب‌هوک
- `/finance` — شاخص‌های سود و زیان، مطالبات، تفکیک و مدیریت هزینه‌ها

## اسکریپت‌ها

- `npm run dev` — اجرای محیط توسعه
- `npm run lint` — بررسی ESLint
- `npm run typecheck` — بررسی نوع‌ها با TypeScript
- `npm test` — تست‌های واحد هسته دامنه (`node:test` از طریق tsx)
- `npm run build` — ساخت نسخه تولید
- `npm run db:seed` — اجرای seed تکرارپذیر

## کیفیت کد و نسخه‌بندی

- هر push و pull request در GitHub Actions با خط لوله [CI](.github/workflows/ci.yml)
  بررسی می‌شود: lint، typecheck، تست‌های واحد، اعمال migration و seed روی یک
  PostgreSQL 17 ایزوله و بیلد تولیدی.
- منطق کسب‌وکار خالص در `src/lib/domain` قرار دارد و برای هر تابع آن تست واحد
  کنار همان فایل نوشته می‌شود.
- تغییرات نسخه‌ها در [CHANGELOG.md](CHANGELOG.md) ثبت و مطابق
  [Semantic Versioning](https://semver.org/lang/fa/) برچسب (`git tag v1.0.0`)
  می‌خورند.
- برای قواعد مشارکت، ساختار لایه‌ها و فرآیند Pull Request
  [CONTRIBUTING.md](CONTRIBUTING.md) را ببینید.
