import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { safeShopSelect, safeUserSelect } from "@/lib/safe-selects";
import { UserRole } from "@/generated/prisma/client";

export { hashPassword, verifyPassword };

const SESSION_COOKIE_NAME = "modirforoosh_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

export type SessionPayload = {
  userId: string;
  role: UserRole;
  shopId: string | null;
  exp: number;
};

export class AuthError extends Error {
  readonly status: 401 | 403;
  readonly code: string;

  constructor(status: 401 | 403, code: string, message: string) {
    super(message);
    this.name = "AuthError";
    this.status = status;
    this.code = code;
  }
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET;

  if (!secret || secret.length < 16) {
    throw new Error("SESSION_SECRET must be set and at least 16 characters long");
  }

  return secret;
}

function signValue(value: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(value)
    .digest("base64url");
}

function encodeSession(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );

  return `${data}.${signValue(data)}`;
}

function isUserRole(value: unknown): value is UserRole {
  return (
    typeof value === "string" &&
    Object.values(UserRole).includes(value as UserRole)
  );
}

function decodeSession(token: string): SessionPayload | null {
  const parts = token.split(".");

  if (parts.length !== 2) {
    return null;
  }

  const [data, signature] = parts;
  if (!data || !signature) {
    return null;
  }

  const expectedSignature = Buffer.from(signValue(data), "utf8");
  const actualSignature = Buffer.from(signature, "utf8");

  if (
    expectedSignature.length !== actualSignature.length ||
    !timingSafeEqual(expectedSignature, actualSignature)
  ) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(
      Buffer.from(data, "base64url").toString("utf8"),
    );

    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }

    const candidate = parsed as Record<string, unknown>;

    if (
      typeof candidate.userId !== "string" ||
      !isUserRole(candidate.role) ||
      (candidate.shopId !== null && typeof candidate.shopId !== "string") ||
      typeof candidate.exp !== "number" ||
      !Number.isFinite(candidate.exp)
    ) {
      return null;
    }

    if (candidate.exp <= Math.floor(Date.now() / 1000)) {
      return null;
    }

    return {
      userId: candidate.userId,
      role: candidate.role,
      shopId: candidate.shopId as string | null,
      exp: candidate.exp,
    };
  } catch {
    return null;
  }
}

function isSecureCookie(): boolean {
  if (process.env.SESSION_COOKIE_SECURE === "true") {
    return true;
  }

  if (process.env.SESSION_COOKIE_SECURE === "false") {
    return false;
  }

  return process.env.NODE_ENV === "production";
}

export async function createSession(
  user: { id: string; role: UserRole; shopId: string | null },
): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const token = encodeSession({
    userId: user.id,
    role: user.role,
    shopId: user.shopId,
    exp,
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    expires: new Date(exp * 1000),
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  return decodeSession(token);
}

export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureCookie(),
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
}

export async function requireAuth(): Promise<SessionPayload> {
  const session = await getSession();

  if (!session) {
    throw new AuthError(401, "UNAUTHENTICATED", "ابتدا وارد حساب کاربری شوید.");
  }

  return session;
}

export async function requireShopContext() {
  const session = await requireAuth();

  if (session.role !== "SHOP_OWNER") {
    throw new AuthError(
      403,
      "SHOP_ACCESS_DENIED",
      "این بخش فقط برای مالک فروشگاه قابل دسترسی است.",
    );
  }

  if (!session.shopId) {
    throw new AuthError(
      403,
      "SHOP_NOT_ASSIGNED",
      "حساب کاربری به هیچ فروشگاهی متصل نیست.",
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      ...safeUserSelect,
      shop: { select: safeShopSelect },
    },
  });

  if (
    !user ||
    user.role !== "SHOP_OWNER" ||
    user.shopId !== session.shopId ||
    !user.shop
  ) {
    throw new AuthError(
      403,
      "SHOP_ACCESS_DENIED",
      "دسترسی به فروشگاه مجاز نیست.",
    );
  }

  if (user.shop.status !== "ACTIVE") {
    throw new AuthError(
      403,
      "SHOP_SUSPENDED",
      "فروشگاه شما تعلیق شده است.",
    );
  }

  const { shop, ...safeUser } = user;

  return { session, user: safeUser, shop };
}

export async function requireSuperAdmin() {
  const session = await requireAuth();

  if (session.role !== "SUPER_ADMIN") {
    throw new AuthError(
      403,
      "SUPER_ADMIN_REQUIRED",
      "این عملیات فقط برای مدیر کل مجاز است.",
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: safeUserSelect,
  });

  if (!user || user.role !== "SUPER_ADMIN") {
    throw new AuthError(
      403,
      "SUPER_ADMIN_REQUIRED",
      "این عملیات فقط برای مدیر کل مجاز است.",
    );
  }

  return { session, user };
}
