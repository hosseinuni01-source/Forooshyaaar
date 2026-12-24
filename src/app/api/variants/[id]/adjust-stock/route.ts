import {
  apiError,
  apiJson,
  handleApiError,
  readJsonBody,
  zodErrorMessage,
} from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { adjustStockManual } from "@/lib/services/inventory";
import { stockAdjustSchema } from "@/lib/validation/products";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { shop, user } = await requireShopContext();
    const { id } = await context.params;
    const body = await readJsonBody(request);

    if (!body.ok) {
      return body.response;
    }

    const parsed = stockAdjustSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const result = await adjustStockManual({
      shopId: shop.id,
      variantId: id,
      quantityDelta: parsed.data.quantityDelta,
      reason: parsed.data.reason,
      userId: user.id,
    });

    return apiJson(result);
  } catch (error) {
    return handleApiError(error);
  }
}
