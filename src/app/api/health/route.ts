import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const timestamp = new Date().toISOString();

  try {
    await prisma.$queryRaw`SELECT 1`;

    return Response.json(
      { status: "ok", db: "connected", timestamp },
      { status: 200 },
    );
  } catch {
    return Response.json(
      { status: "error", db: "disconnected", timestamp },
      { status: 503 },
    );
  }
}
