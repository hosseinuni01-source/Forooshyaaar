import { z } from "zod";
import { optionalNullableText, tomanField } from "@/lib/validation/common";

export const expenseCategoryValues = [
  "PACKAGING",
  "SHIPPING",
  "ADS",
  "RENT",
  "SALARY",
  "OTHER",
] as const;

export const expenseCategorySchema = z.enum(expenseCategoryValues);

function parseExpenseDate(value: unknown): Date {
  if (value instanceof Date) {
    if (!Number.isNaN(value.getTime())) {
      return value;
    }
    throw new RangeError("تاریخ هزینه نامعتبر است.");
  }

  if (typeof value !== "string") {
    throw new RangeError("تاریخ هزینه نامعتبر است.");
  }

  const trimmed = value.trim();

  if (!trimmed) {
    throw new RangeError("تاریخ هزینه نامعتبر است.");
  }

  const date = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? new Date(`${trimmed}T00:00:00.000Z`)
    : new Date(trimmed);

  if (Number.isNaN(date.getTime())) {
    throw new RangeError("تاریخ هزینه نامعتبر است.");
  }

  return date;
}

const expenseDateField = z.union([z.string(), z.date()]).transform(
  (value, ctx) => {
    try {
      return parseExpenseDate(value);
    } catch {
      ctx.addIssue({
        code: "custom",
        message: "تاریخ هزینه نامعتبر است.",
      });
      return z.NEVER;
    }
  },
);

const expenseFields = {
  category: expenseCategorySchema,
  title: z
    .string()
    .trim()
    .min(2, "عنوان هزینه باید حداقل ۲ نویسه باشد.")
    .max(200, "عنوان هزینه نمی‌تواند بیش از ۲۰۰ نویسه باشد."),
  amount: tomanField({
    allowZero: false,
    message: "مبلغ هزینه باید عدد صحیح و بزرگ‌تر از صفر به تومان باشد.",
  }),
  incurredAt: expenseDateField,
  notes: optionalNullableText(1000, "یادداشت"),
};

export const expenseCreateSchema = z.object(expenseFields).strict();

export const expenseUpdateSchema = z
  .object({
    category: expenseFields.category.optional(),
    title: expenseFields.title.optional(),
    amount: expenseFields.amount.optional(),
    incurredAt: expenseDateField.optional(),
    notes: optionalNullableText(1000, "یادداشت"),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "حداقل یک فیلد برای ویرایش هزینه لازم است.",
  );

export type ExpenseCreateInput = z.infer<typeof expenseCreateSchema>;
export type ExpenseUpdateInput = z.infer<typeof expenseUpdateSchema>;
