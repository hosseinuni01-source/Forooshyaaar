import { apiJson, handleApiError } from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { getWebhookConfig } from "@/lib/services/webhooks";

export async function GET() {
  try {
    const { shop } = await requireShopContext();
    const config = await getWebhookConfig(shop.id);

    return apiJson(config);
  } catch (error) {
    return handleApiError(error);
  }
}
