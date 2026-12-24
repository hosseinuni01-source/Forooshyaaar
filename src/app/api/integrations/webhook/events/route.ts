import { apiJson, handleApiError } from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { listWebhookEvents } from "@/lib/services/webhooks";

export async function GET() {
  try {
    const { shop } = await requireShopContext();
    const events = await listWebhookEvents(shop.id);

    return apiJson({ events });
  } catch (error) {
    return handleApiError(error);
  }
}
