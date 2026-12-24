import { AuthError } from "@/lib/auth";
import { serializeBigInts } from "@/lib/domain/money";
import {
  InsufficientStockError,
  InvalidStateError,
  NotFoundError,
  PlanLimitError,
  ValidationError,
} from "@/lib/services/inventory";

export function apiJson(data: unknown, status = 200): Response {
  return Response.json(serializeBigInts(data), { status });
}

export function apiError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

export async function readJsonBody(
  request: Request,
): Promise<
  { ok: true; data: unknown } | { ok: false; response: Response }
> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: apiError("بدنه درخواست نامعتبر است.", 400),
    };
  }
}

export async function readOptionalJsonBody(
  request: Request,
): Promise<
  { ok: true; data: unknown } | { ok: false; response: Response }
> {
  try {
    const raw = await request.text();

    if (!raw.trim()) {
      return { ok: true, data: {} };
    }

    return { ok: true, data: JSON.parse(raw) as unknown };
  } catch {
    return {
      ok: false,
      response: apiError("بدنه درخواست نامعتبر است.", 400),
    };
  }
}

export function zodErrorMessage(error: {
  issues: ReadonlyArray<{ message: string }>;
}): string {
  return error.issues[0]?.message ?? "اطلاعات وارد شده معتبر نیست.";
}

function hasPrismaCode(error: unknown, code: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === code
  );
}

export function handleApiError(
  error: unknown,
  options?: { uniqueMessage?: string; foreignKeyMessage?: string },
): Response {
  if (error instanceof AuthError) {
    return apiError(error.message, error.status);
  }

  if (error instanceof ValidationError || error instanceof RangeError) {
    return apiError(error.message, 400);
  }

  if (error instanceof NotFoundError) {
    return apiError(error.message, 404);
  }

  if (error instanceof PlanLimitError) {
    return apiError(error.message, 403);
  }

  if (
    error instanceof InsufficientStockError ||
    error instanceof InvalidStateError
  ) {
    return apiError(error.message, 409);
  }

  if (hasPrismaCode(error, "P2002")) {
    return apiError(
      options?.uniqueMessage ?? "رکوردی با این مشخصات از قبل وجود دارد.",
      409,
    );
  }

  if (hasPrismaCode(error, "P2003")) {
    return apiError(
      options?.foreignKeyMessage ??
        "این رکورد در بخش دیگری استفاده شده و قابل تغییر یا حذف نیست.",
      409,
    );
  }

  console.error("API error:", error instanceof Error ? error.message : error);

  return apiError("خطای داخلی سرور رخ داد. لطفاً دوباره تلاش کنید.", 500);
}
