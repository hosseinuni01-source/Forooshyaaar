import { createSession, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeUserSelect } from "@/lib/safe-selects";
import { loginSchema } from "@/lib/validation/auth";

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

  const parsed = loginSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "اطلاعات وارد شده معتبر نیست.",
      },
      { status: 400 },
    );
  }

  const { email, password } = parsed.data;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { ...safeUserSelect, passwordHash: true },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return Response.json(
        { error: "ایمیل یا رمز عبور نادرست است." },
        { status: 401 },
      );
    }

    const { passwordHash: _passwordHash, ...safeUser } = user;
    void _passwordHash;

    await createSession(safeUser);

    return Response.json({ user: safeUser });
  } catch {
    return Response.json(
      { error: "ورود با خطا مواجه شد. لطفاً دوباره تلاش کنید." },
      { status: 500 },
    );
  }
}
