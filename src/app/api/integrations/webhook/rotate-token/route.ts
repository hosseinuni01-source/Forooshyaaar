import { apiJson, handleApiError } from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import {
  rotateWebhookToken,
  WEBHOOK_ENDPOINT_PATH,
  WEBHOOK_INVENTORY_PATH,
} from "@/lib/services/webhooks";

export async function POST() {
  try {
    const { shop } = await requireShopContext();
    const rotated = await rotateWebhookToken(shop.id);

    return apiJson({
      ...rotated,
      endpointPath: WEBHOOK_ENDPOINT_PATH,
      inventorySyncPath: WEBHOOK_INVENTORY_PATH,
      message:
        "توکن جدید وب‌هوک ساخته شد. این توکن فقط همین یک بار نمایش داده می‌شود؛ آن را در فروشگاه بیرونی خود ذخیره کنید.",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
