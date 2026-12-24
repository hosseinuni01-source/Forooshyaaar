import { z } from "zod";
import {
  idSchema,
  nonNegativeIntField,
  optionalNullableText,
  tomanField,
} from "@/lib/validation/common";

const attributesSchema = z
  .record(z.string(), z.string())
  .refine(
    (attributes) =>
      Object.entries(attributes).every(
        ([key, value]) =>
          key.trim().length > 0 &&
          key.trim().length <= 60 &&
          value.trim().length <= 200,
      ),
    "ویژگی‌ها باید نام غیرخالی (حداکثر ۶۰ نویسه) و مقدار حداکثر ۲۰۰ نویسه داشته باشند.",
  )
  .refine(
    (attributes) => Object.keys(attributes).length <= 20,
    "حداکثر ۲۰ ویژگی برای هر واریانت مجاز است.",
  )
  .transform((attributes) =>
    Object.fromEntries(
      Object.entries(attributes).map(([key, value]) => [
        key.trim(),
        value.trim(),
      ]),
    ),
  );

export const categoryCreateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "نام دسته‌بندی باید حداقل ۲ نویسه باشد.")
      .max(100, "نام دسته‌بندی نمی‌تواند بیش از ۱۰۰ نویسه باشد."),
  })
  .strict();

export const variantCreateSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(1, "کد SKU الزامی است.")
      .max(80, "کد SKU نمی‌تواند بیش از ۸۰ نویسه باشد."),
    title: z
      .string()
      .trim()
      .min(1, "عنوان واریانت الزامی است.")
      .max(200, "عنوان واریانت نمی‌تواند بیش از ۲۰۰ نویسه باشد."),
    attributes: attributesSchema.default({}),
    buyPrice: tomanField(),
    salePrice: tomanField(),
    stock: nonNegativeIntField("موجودی اولیه باید عدد صحیح نامنفی باشد.").default(0),
    minStock: nonNegativeIntField("حداقل موجودی باید عدد صحیح نامنفی باشد.").default(0),
  })
  .strict();

export const productCreateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "نام محصول باید حداقل ۲ نویسه باشد.")
      .max(200, "نام محصول نمی‌تواند بیش از ۲۰۰ نویسه باشد."),
    description: optionalNullableText(2000, "توضیحات"),
    categoryId: idSchema.nullable().optional(),
    unit: z
      .string()
      .trim()
      .min(1, "واحد شمارش الزامی است.")
      .max(40, "واحد شمارش نمی‌تواند بیش از ۴۰ نویسه باشد.")
      .default("عدد"),
    isActive: z.boolean().optional(),
    variants: z
      .array(variantCreateSchema)
      .min(1, "حداقل یک واریانت برای محصول لازم است.")
      .max(100, "حداکثر ۱۰۰ واریانت برای هر محصول مجاز است."),
  })
  .strict();

export const productUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "نام محصول باید حداقل ۲ نویسه باشد.")
      .max(200, "نام محصول نمی‌تواند بیش از ۲۰۰ نویسه باشد.")
      .optional(),
    description: optionalNullableText(2000, "توضیحات"),
    categoryId: idSchema.nullable().optional(),
    unit: z
      .string()
      .trim()
      .min(1, "واحد شمارش الزامی است.")
      .max(40, "واحد شمارش نمی‌تواند بیش از ۴۰ نویسه باشد.")
      .optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "حداقل یک فیلد برای ویرایش محصول لازم است.",
  );

export const variantUpdateSchema = z
  .object({
    sku: z
      .string()
      .trim()
      .min(1, "کد SKU الزامی است.")
      .max(80, "کد SKU نمی‌تواند بیش از ۸۰ نویسه باشد.")
      .optional(),
    title: z
      .string()
      .trim()
      .min(1, "عنوان واریانت الزامی است.")
      .max(200, "عنوان واریانت نمی‌تواند بیش از ۲۰۰ نویسه باشد.")
      .optional(),
    attributes: attributesSchema.optional(),
    buyPrice: tomanField().optional(),
    salePrice: tomanField().optional(),
    minStock: nonNegativeIntField("حداقل موجودی باید عدد صحیح نامنفی باشد.").optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "حداقل یک فیلد برای ویرایش واریانت لازم است.",
  );

export const stockAdjustSchema = z
  .object({
    quantityDelta: z.coerce
      .number({ error: "مقدار تغییر موجودی باید عدد صحیح باشد." })
      .int("مقدار تغییر موجودی باید عدد صحیح باشد.")
      .min(-1_000_000, "مقدار تغییر موجودی خارج از محدوده مجاز است.")
      .max(1_000_000, "مقدار تغییر موجودی خارج از محدوده مجاز است.")
      .refine((value) => value !== 0, "مقدار تغییر موجودی نمی‌تواند صفر باشد."),
    reason: z
      .string()
      .trim()
      .min(2, "ثبت دلیل تغییر موجودی الزامی است.")
      .max(300, "دلیل تغییر موجودی نمی‌تواند بیش از ۳۰۰ نویسه باشد."),
  })
  .strict();
