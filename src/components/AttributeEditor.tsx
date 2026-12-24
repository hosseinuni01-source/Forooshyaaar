"use client";

import { btnGhost, inputClass } from "@/components/ui";

export type AttributeRow = { key: string; value: string };

export function attributesToRows(
  attributes: Record<string, string> | undefined | null,
): AttributeRow[] {
  const rows = Object.entries(attributes ?? {}).map(([key, value]) => ({
    key,
    value,
  }));
  return rows.length > 0 ? rows : [{ key: "", value: "" }];
}

export function rowsToAttributes(
  rows: AttributeRow[],
): Record<string, string> {
  const result: Record<string, string> = {};

  for (const row of rows) {
    const key = row.key.trim();
    if (!key) continue;
    result[key] = row.value.trim();
  }

  return result;
}

export default function AttributeEditor({
  rows,
  onChange,
  placeholderKey = "مثلاً رنگ",
  placeholderValue = "مثلاً مشکی",
}: {
  rows: AttributeRow[];
  onChange: (rows: AttributeRow[]) => void;
  placeholderKey?: string;
  placeholderValue?: string;
}) {
  function updateRow(index: number, patch: Partial<AttributeRow>) {
    onChange(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function removeRow(index: number) {
    const next = rows.filter((_, i) => i !== index);
    onChange(next.length > 0 ? next : [{ key: "", value: "" }]);
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-slate-700">
          ویژگی‌ها (کلید و مقدار)
        </span>
        <button
          type="button"
          onClick={() => onChange([...rows, { key: "", value: "" }])}
          className={btnGhost}
        >
          + افزودن ویژگی
        </button>
      </div>

      <div className="space-y-2">
        {rows.map((row, index) => (
          <div key={index} className="flex items-start gap-2">
            <input
              type="text"
              value={row.key}
              onChange={(event) => updateRow(index, { key: event.target.value })}
              placeholder={placeholderKey}
              aria-label={`نام ویژگی ${index + 1}`}
              className={`${inputClass} flex-1`}
            />
            <input
              type="text"
              value={row.value}
              onChange={(event) => updateRow(index, { value: event.target.value })}
              placeholder={placeholderValue}
              aria-label={`مقدار ویژگی ${index + 1}`}
              className={`${inputClass} flex-[1.4]`}
            />
            <button
              type="button"
              onClick={() => removeRow(index)}
              aria-label="حذف ویژگی"
              className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-400">
        هر ردیف به صورت «نام ویژگی: مقدار» روی واریانت ذخیره می‌شود؛ برای کالای
        دیجیتال مثلاً «گارانتی» و برای پوشاک مثلاً «سایز» یا «جنس».
      </p>
    </div>
  );
}
