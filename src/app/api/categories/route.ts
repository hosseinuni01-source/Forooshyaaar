import {
  apiError,
  apiJson,
  handleApiError,
  readJsonBody,
  zodErrorMessage,
} from "@/lib/api";
import { requireShopContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { categoryCreateSchema } from "@/lib/validation/products";

export async function GET() {
  try {
    const { shop } = await requireShopContext();

    const categories = await prisma.category.findMany({
      where: { shopId: shop.id },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        createdAt: true,
        _count: { select: { products: true } },
      },
    });

    return apiJson({
      categories: categories.map(({ _count, ...category }) => ({
        ...category,
        productCount: _count.products,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const { shop } = await requireShopContext();
    const body = await readJsonBody(request);

    if (!body.ok) {
      return body.response;
    }

    const parsed = categoryCreateSchema.safeParse(body.data);

    if (!parsed.success) {
      return apiError(zodErrorMessage(parsed.error), 400);
    }

    const category = await prisma.category.create({
      data: {
        shopId: shop.id,
        name: parsed.data.name,
      },
      select: { id: true, name: true, createdAt: true },
    });

    return apiJson({ category }, 201);
  } catch (error) {
    return handleApiError(error, {
      uniqueMessage: "دسته‌بندی با این نام از قبل وجود دارد.",
    });
  }
}
