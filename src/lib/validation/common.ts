import { z } from "zod";
import { parseTomanBigInt } from "@/lib/domain/money";

export const idSchema = z.string().trim().min(1, "شناسه معتبر نیست.");

export const tomanField = (options?: {
  allowZero?: boolean;
  message?: string;
}) =>
  z.unknown().transform((value, ctx) => {
    try {
      return parseTomanBigInt(value, {
        allowZero: options?.allowZero ?? true,
      });
    } catch {
      ctx.addIssue({
        code: "custom",
        message:
          options?.message ??
          "مبلغ باید یک عدد صحیح نامنفی به تومان باشد.",
      });
      return z.NEVER;
    }
  });

export const nonNegativeIntField = (message = "عدد وارد شده باید صحیح و نامنفی باشد.") =>
  z.coerce.number({ error: message }).int(message).min(0, message).max(1_000_000, message);

export const positiveIntField = (message = "عدد وارد شده باید صحیح و بزرگ‌تر از صفر باشد.") =>
  z.coerce.number({ error: message }).int(message).min(1, message).max(1_000_000, message);

export const optionalNullableText = (max: number, label = "متن") =>
  z
    .union([
      z.string().trim().max(max, `${label} نمی‌تواند بیش از ${max} نویسه باشد.`),
      z.null(),
    ])
    .optional()
    .transform((value) => (value === "" ? null : value));

export const searchQuerySchema = z
  .string()
  .trim()
  .max(100, "عبارت جستجو طولانی است.")
  .optional();
