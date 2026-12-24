import { z } from "zod";
import {
  idSchema,
  optionalNullableText,
  positiveIntField,
  tomanField,
} from "@/lib/validation/common";
import { customerCreateSchema } from "@/lib/validation/customers";

export const orderChannelValues = [
  "INSTAGRAM",
  "WHATSAPP",
  "TELEGRAM",
  "WEB",
  "MANUAL",
] as const;

export const paymentStatusValues = ["UNPAID", "PARTIAL", "PAID"] as const;

export const nonCancelledFulfillmentValues = [
  "NEW",
  "PREPARING",
  "SHIPPED",
  "DELIVERED",
] as const;

const channelSchema = z.enum(orderChannelValues);
const paymentStatusSchema = z.enum(paymentStatusValues);
const nonCancelledFulfillmentSchema = z.enum(nonCancelledFulfillmentValues);

export const orderItemCreateSchema = z
  .object({
    variantId: idSchema,
    quantity: positiveIntField("تعداد هر قلم باید عدد صحیح مثبت باشد."),
  })
  .strict();

export const orderCreateSchema = z
  .object({
    customerId: idSchema.optional(),
    newCustomer: customerCreateSchema.optional(),
    channel: channelSchema,
    paymentStatus: paymentStatusSchema.default("UNPAID"),
    paidAmount: tomanField().optional(),
    paymentMethod: optionalNullableText(80, "روش پرداخت"),
    paymentReference: optionalNullableText(120, "شماره پیگیری پرداخت"),
    shippingFee: tomanField().optional(),
    discountAmount: tomanField().optional(),
    notes: optionalNullableText(1000, "یادداشت"),
    items: z
      .array(orderItemCreateSchema)
      .min(1, "حداقل یک قلم کالا برای ثبت سفارش لازم است.")
      .max(100, "حداکثر ۱۰۰ قلم کالا در هر سفارش مجاز است."),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.customerId && !data.newCustomer) {
      ctx.addIssue({
        code: "custom",
        path: ["customerId"],
        message:
          "مشتری را انتخاب کنید یا اطلاعات مشتری جدید را برای ثبت سریع وارد کنید.",
      });
    }

    if (data.customerId && data.newCustomer) {
      ctx.addIssue({
        code: "custom",
        path: ["customerId"],
        message:
          "هم مشتری موجود انتخاب شده و هم مشتری جدید وارد شده است؛ فقط یکی را مشخص کنید.",
      });
    }

    const seenVariantIds = new Set<string>();
    data.items.forEach((item, index) => {
      if (seenVariantIds.has(item.variantId)) {
        ctx.addIssue({
          code: "custom",
          path: ["items", index, "variantId"],
          message:
            "هر واریانت فقط یک بار می‌تواند در یک سفارش قرار بگیرد؛ تعداد را در همان قلم افزایش دهید.",
        });
      }
      seenVariantIds.add(item.variantId);
    });
  });

export const orderUpdateSchema = z
  .object({
    paymentStatus: paymentStatusSchema.optional(),
    paidAmount: tomanField().optional(),
    paymentMethod: optionalNullableText(80, "روش پرداخت"),
    paymentReference: optionalNullableText(120, "شماره پیگیری پرداخت"),
    fulfillmentStatus: nonCancelledFulfillmentSchema.optional(),
    notes: optionalNullableText(1000, "یادداشت"),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    "حداقل یک فیلد برای ویرایش سفارش لازم است.",
  );

export const orderCancelSchema = z
  .object({
    markRefunded: z.boolean().optional(),
  })
  .strict();

export type OrderCreateInput = z.infer<typeof orderCreateSchema>;
export type OrderUpdateInput = z.infer<typeof orderUpdateSchema>;
export type OrderCancelInput = z.infer<typeof orderCancelSchema>;
