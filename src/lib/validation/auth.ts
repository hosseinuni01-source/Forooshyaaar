import { z } from "zod";

const emailSchema = z.preprocess(
  (value) => (typeof value === "string" ? value.trim().toLowerCase() : value),
  z.email("ایمیل معتبر وارد کنید"),
);

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "نام و نام خانوادگی باید حداقل ۲ نویسه باشد")
    .max(120, "نام و نام خانوادگی نمی‌تواند بیش از ۱۲۰ نویسه باشد"),
  email: emailSchema,
  password: z
    .string()
    .min(8, "رمز عبور باید حداقل ۸ نویسه باشد")
    .max(128, "رمز عبور نمی‌تواند بیش از ۱۲۸ نویسه باشد"),
  shopName: z
    .string()
    .trim()
    .min(2, "نام فروشگاه باید حداقل ۲ نویسه باشد")
    .max(120, "نام فروشگاه نمی‌تواند بیش از ۱۲۰ نویسه باشد"),
  businessType: z
    .string()
    .trim()
    .max(120, "نوع کسب‌وکار نمی‌تواند بیش از ۱۲۰ نویسه باشد")
    .optional()
    .transform((value) => (value ? value : undefined)),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "رمز عبور را وارد کنید").max(128),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
