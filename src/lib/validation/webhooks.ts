import { z } from "zod";
import { optionalNullableText, positiveIntField, tomanField } from "@/lib/validation/common";
import { paymentStatusValues } from "@/lib/validation/orders";

export const webhookSourceValues = [
  "INSTAGRAM",
  "WHATSAPP",
  "TELEGRAM",
  "WEB",
] as const;

export const webhookOrderPayloadSchema = z
  .object({
    source: z.enum(webhookSourceValues),
    externalEventId: z
      .string()
      .trim()
      .min(1, "شناسه رویداد خارجی (externalEventId) الزامی است.")
      .max(128, "شناسه رویداد خارجی نمی‌تواند بیش از ۱۲۸ نویسه باشد."),
    customer: z
      .object({
        fullName: z
          .string()
          .trim()
          .min(2, "نام مشتری باید حداقل ۲ نویسه باشد.")
          .max(120, "نام مشتری نمی‌تواند بیش از ۱۲۰ نویسه باشد."),
        phone: optionalNullableText(30, "شماره تلفن"),
        address: optionalNullableText(500, "آدرس"),
      })
      .strict(),
    items: z
      .array(
        z
          .object({
            sku: z
              .string()
              .trim()
              .min(1, "کد SKU هر قلم الزامی است.")
              .max(80, "کد SKU نمی‌تواند بیش از ۸۰ نویسه باشد."),
            quantity: positiveIntField("تعداد هر قلم باید عدد صحیح مثبت باشد."),
          })
          .strict(),
      )
      .min(1, "حداقل یک قلم کالا برای سفارش وب‌هوک لازم است.")
      .max(100, "حداکثر ۱۰۰ قلم کالا در هر سفارش وب‌هوک مجاز است."),
    shippingFee: tomanField().optional(),
    discountAmount: tomanField().optional(),
    paymentStatus: z.enum(paymentStatusValues).optional(),
    paidAmount: tomanField().optional(),
    paymentMethod: optionalNullableText(80, "روش پرداخت"),
    paymentReference: optionalNullableText(120, "شماره پیگیری پرداخت"),
    notes: optionalNullableText(1000, "یادداشت"),
  })
  .strict()
  .superRefine((data, ctx) => {
    const seenSkus = new Set<string>();
    data.items.forEach((item, index) => {
      const normalized = item.sku;
      if (seenSkus.has(normalized)) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "sku"],
          message:
            "هر SKU فقط یک بار می‌تواند در سفارش وب‌هوک قرار بگیرد؛ تعداد را در همان قلم افزایش دهید.",
        });
      }
      seenSkus.add(normalized);
    });
  });

export type WebhookOrderPayloadInput = z.infer<typeof webhookOrderPayloadSchema>;
