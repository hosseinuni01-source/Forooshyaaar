import { z } from "zod";
import { optionalNullableText } from "@/lib/validation/common";

export const customerCreateSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "نام و نام خانوادگی مشتری باید حداقل ۲ نویسه باشد.")
      .max(120, "نام مشتری نمی‌تواند بیش از ۱۲۰ نویسه باشد."),
    phone: optionalNullableText(30, "شماره تلفن"),
    address: optionalNullableText(500, "آدرس"),
    notes: optionalNullableText(1000, "یادداشت"),
  })
  .strict();

export const customerUpdateSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "نام و نام خانوادگی مشتری باید حداقل ۲ نویسه باشد.")
      .max(120, "نام مشتری نمی‌تواند بیش از ۱۲۰ نویسه باشد.")
      .optional(),
    phone: optionalNullableText(30, "شماره تلفن"),
    address: optionalNullableText(500, "آدرس"),
    notes: optionalNullableText(1000, "یادداشت"),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "حداقل یک فیلد برای ویرایش مشتری لازم است.",
  );
