import {
  apiError,
  apiJson,
  handleApiError,
  readOptionalJsonBody,
  zodErrorMessage,
} from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { cancelOrderAtomic } from "@/lib/services/orders";
import { orderCancelSchema } from "@/lib/validation/orders";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { shop, user } = await requireShopContext();
    const { id } = await context.params;
    const body = await readOptionalJsonBody(request);

    if (!body.ok) {
      return body.response;
    }

    const parsed = orderCancelSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const order = await cancelOrderAtomic(shop.id, id, {
      markRefunded: parsed.data.markRefunded ?? false,
      userId: user.id,
    });

    return apiJson({
      order,
      message: parsed.data.markRefunded
        ? "سفارش لغو شد، موجودی کالاها به انبار بازگشت و وضعیت پرداخت «بازپرداخت‌شده» ثبت شد."
        : "سفارش لغو شد و موجودی کالاها به انبار بازگشت.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
