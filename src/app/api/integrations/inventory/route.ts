import { apiJson, handleApiError } from "@/lib/api";
import {
  getInventorySnapshot,
  verifyWebhookToken,
} from "@/lib/services/webhooks";

export async function GET(request: Request) {
  try {
    const token = request.headers.get("x-webhook-token");
    const shop = await verifyWebhookToken(token);
    const { searchParams } = new URL(request.url);
    const sku = (searchParams.get("sku") ?? "").trim() || undefined;
    const snapshot = await getInventorySnapshot(shop.id, sku);

    return apiJson(snapshot);
  } catch (error) {
    return handleApiError(error);
  }
}
