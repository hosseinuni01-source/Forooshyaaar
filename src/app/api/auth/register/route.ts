import { createSession, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeShopSelect, safeUserSelect } from "@/lib/safe-selects";
import { registerSchema } from "@/lib/validation/auth";

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "بدنه درخواست نامعتبر است." },
      { status: 400 },
    );
  }

  const parsed = registerSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "اطلاعات وارد شده معتبر نیست.",
      },
      { status: 400 },
    );
  }

  const { fullName, email, password, shopName, businessType } = parsed.data;

  try {
    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return Response.json(
        { error: "این ایمیل قبلاً ثبت شده است." },
        { status: 409 },
      );
    }

    const passwordHash = hashPassword(password);

    const result = await prisma.$transaction(async (tx) => {
      const shop = await tx.shop.create({
        data: {
          name: shopName,
          businessType: businessType ?? null,
        },
        select: safeShopSelect,
      });

      const user = await tx.user.create({
        data: {
          email,
          passwordHash,
          fullName,
          role: "SHOP_OWNER",
          shopId: shop.id,
        },
        select: safeUserSelect,
      });

      return { user, shop };
    });

    await createSession(result.user);

    return Response.json(result, { status: 201 });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return Response.json(
        { error: "این ایمیل قبلاً ثبت شده است." },
        { status: 409 },
      );
    }

    return Response.json(
      { error: "ثبت‌نام با خطا مواجه شد. لطفاً دوباره تلاش کنید." },
      { status: 500 },
    );
  }
}
