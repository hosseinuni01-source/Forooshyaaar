import type { Prisma } from "@/generated/prisma/client";

export const safeUserSelect = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  shopId: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

export const safeShopSelect = {
  id: true,
  name: true,
  businessType: true,
  currency: true,
  planTier: true,
  status: true,
  maxProducts: true,
  maxMonthlyOrders: true,
  leadTimeDays: true,
  safetyBufferDays: true,
  webhookTokenPrefix: true,
  createdAt: true,
} satisfies Prisma.ShopSelect;
