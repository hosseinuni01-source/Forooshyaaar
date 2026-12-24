import { apiJson, handleApiError } from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { receivePurchaseOrder } from "@/lib/services/purchase-orders";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_request: Request, context: RouteContext) {
  try {
    const { shop, user } = await requireShopContext();
    const { id } = await context.params;

    const purchaseOrder = await receivePurchaseOrder({
      shopId: shop.id,
      purchaseOrderId: id,
      userId: user.id,
    });

    return apiJson({ purchaseOrder });
  } catch (error) {
    return handleApiError(error);
  }
}
