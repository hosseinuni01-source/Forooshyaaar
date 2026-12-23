export default function Home() {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-8 text-right shadow-sm">
        <p className="mb-2 text-sm font-medium text-emerald-700">
          فاز ۰ — اسکلت پروژه
        </p>
        <h1 className="mb-4 text-2xl font-bold text-slate-900 sm:text-3xl">
          مدیرفروش
        </h1>
        <p className="mb-6 leading-7 text-slate-600">
          پلتفرم مدیریت یکپارچه فروش چندفروشگاهی. این صفحه وضعیت اولیه پروژه را
          نمایش می‌دهد.
        </p>
        <a
          href="/api/health"
          className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-700"
        >
          بررسی وضعیت سرویس
        </a>
      </section>
    </main>
  );
}
