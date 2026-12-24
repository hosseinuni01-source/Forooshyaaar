import {
  apiError,
  apiJson,
  handleApiError,
  readJsonBody,
  zodErrorMessage,
} from "@/lib/api";
import {
  processIncomingWebhookOrder,
  verifyWebhookToken,
} from "@/lib/services/webhooks";
import { webhookOrderPayloadSchema } from "@/lib/validation/webhooks";

export async function POST(request: Request) {
  try {
    const token = request.headers.get("x-webhook-token");
    const shop = await verifyWebhookToken(token);

    const body = await readJsonBody(request);

    if (!body.ok) {
      return body.response;
    }

    const parsed = webhookOrderPayloadSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const result = await processIncomingWebhookOrder({
      shopId: shop.id,
      payload: parsed.data,
    });

    return apiJson(result, result.duplicate ? 200 : 201);
  } catch (error) {
    return handleApiError(error);
  }
}
