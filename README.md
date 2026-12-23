# مدیرفروش (ModirForoosh)

پلتفرم مدیریت یکپارچه فروش چندفروشگاهی — فاز ۰: اسکلت پروژه.

## پشته فناوری

- Next.js (App Router) + TypeScript + Tailwind CSS
- Prisma + PostgreSQL
- Docker Compose برای دیتابیس لوکال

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
4. اجرای محیط توسعه:
   ```bash
   npm run dev
   ```

## بررسی سلامت سرویس

```bash
curl http://localhost:3000/api/health
```

## اسکریپت‌ها

- `npm run dev` — اجرای محیط توسعه
- `npm run lint` — بررسی ESLint
- `npm run typecheck` — بررسی نوع‌ها با TypeScript
- `npm run build` — ساخت نسخه تولید
