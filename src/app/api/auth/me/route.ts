import { clearSession, getSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeShopSelect, safeUserSelect } from "@/lib/safe-selects";

export async function GET() {
  const session = await getSession();

  if (!session) {
    return Response.json(
      { error: "ابتدا وارد حساب کاربری شوید." },
      { status: 401 },
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        ...safeUserSelect,
        shop: { select: safeShopSelect },
      },
    });

    if (!user) {
      await clearSession();

      return Response.json(
        { error: "حساب کاربری یافت نشد. لطفاً دوباره وارد شوید." },
        { status: 401 },
      );
    }

    const { shop, ...safeUser } = user;

    return Response.json({
      user: safeUser,
      shop: shop ?? null,
    });
  } catch {
    return Response.json(
      { error: "دریافت اطلاعات کاربر با خطا مواجه شد." },
      { status: 500 },
    );
  }
}
