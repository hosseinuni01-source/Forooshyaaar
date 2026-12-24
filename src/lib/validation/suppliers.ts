import { z } from "zod";
import {
  idSchema,
  optionalNullableText,
  positiveIntField,
  tomanField,
} from "@/lib/validation/common";

export const supplierCreateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "نام تأمین‌کننده باید حداقل ۲ نویسه باشد.")
      .max(150, "نام تأمین‌کننده نمی‌تواند بیش از ۱۵۰ نویسه باشد."),
    phone: optionalNullableText(30, "شماره تلفن"),
    contactInfo: optionalNullableText(200, "اطلاعات تماس"),
    notes: optionalNullableText(1000, "یادداشت"),
  })
  .strict();

export const supplierUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "نام تأمین‌کننده باید حداقل ۲ نویسه باشد.")
      .max(150, "نام تأمین‌کننده نمی‌تواند بیش از ۱۵۰ نویسه باشد.")
      .optional(),
    phone: optionalNullableText(30, "شماره تلفن"),
    contactInfo: optionalNullableText(200, "اطلاعات تماس"),
    notes: optionalNullableText(1000, "یادداشت"),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "حداقل یک فیلد برای ویرایش تأمین‌کننده لازم است.",
  );

export const purchaseOrderCreateSchema = z
  .object({
    supplierId: idSchema,
    extraCost: tomanField().optional(),
    notes: optionalNullableText(1000, "یادداشت"),
    items: z
      .array(
        z
          .object({
            variantId: idSchema,
            quantity: positiveIntField("تعداد باید عدد صحیح مثبت باشد."),
            unitCost: tomanField(),
          })
          .strict(),
      )
      .min(1, "حداقل یک قلم کالا برای سفارش خرید لازم است.")
      .max(100, "حداکثر ۱۰۰ قلم کالا در هر سفارش خرید مجاز است."),
  })
  .strict();
