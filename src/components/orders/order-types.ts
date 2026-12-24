export type Quota = {
  planTier: "FREE" | "PRO";
  used: number;
  limit: number | null;
  remaining: number | null;
};

export type OrderItemVariant = {
  id: string;
  sku: string;
  title: string;
  stock?: number;
  salePrice?: string;
  buyPrice?: string;
  unit?: string;
  product: { id: string; name: string };
};

export type OrderItem = {
  id: string;
  quantity: number;
  lineTotal: string;
  unitSalePriceSnapshot: string;
  unitCostPriceSnapshot: string;
  variant: OrderItemVariant;
};

export type Order = {
  id: string;
  orderNumber: string;
  channel: string;
  paymentStatus: string;
  paidAmount: string;
  paymentMethod: string | null;
  paymentReference: string | null;
  fulfillmentStatus: string;
  shippingFee: string;
  discountAmount: string;
  totalAmount: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  customer: {
    id: string;
    fullName: string;
    phone: string | null;
    address?: string | null;
    notes?: string | null;
  };
  items: OrderItem[];
  itemCount?: number;
  lineCount?: number;
  itemsPreview?: Array<{
    id: string;
    quantity: number;
    productName: string;
    variantTitle: string;
    sku: string;
  }>;
};

export type OrderMovement = {
  id: string;
  variantId: string;
  type: string;
  quantityDelta: number;
  reason: string;
  referenceType: string | null;
  referenceId: string | null;
  createdAt: string;
};

export type CatalogVariant = {
  id: string;
  sku: string;
  title: string;
  buyPrice: string;
  salePrice: string;
  stock: number;
};

export type CatalogProduct = {
  id: string;
  name: string;
  unit: string;
  variants: CatalogVariant[];
};

export type CustomerOption = {
  id: string;
  fullName: string;
  phone: string | null;
  address: string | null;
};

export type CancellableOrder = {
  id: string;
  orderNumber: string;
  paymentStatus: string;
  paidAmount: string;
  totalAmount: string;
  customer: { fullName: string };
};

export type WebhookConfig = {
  hasToken: boolean;
  webhookTokenPrefix: string | null;
  endpointPath: string;
  inventorySyncPath: string;
};

export type WebhookEvent = {
  id: string;
  source: string;
  externalEventId: string;
  status: string;
  orderId: string | null;
  errorMessage: string | null;
  createdAt: string;
  order?: {
    id: string;
    orderNumber: string;
    totalAmount: string;
    fulfillmentStatus: string;
    paymentStatus: string;
  } | null;
};

export type ToastState = { message: string; tone: "success" | "error" };

export const channelLabels: Record<string, string> = {
  INSTAGRAM: "اینستاگرام",
  WHATSAPP: "واتساپ",
  TELEGRAM: "تلگرام",
  WEB: "وب‌سایت",
  MANUAL: "دستی",
};

export const channelOptions = [
  "INSTAGRAM",
  "WHATSAPP",
  "TELEGRAM",
  "WEB",
  "MANUAL",
] as const;

export const paymentMeta: Record<string, { label: string; className: string }> = {
  UNPAID: { label: "پرداخت‌نشده", className: "bg-red-50 text-red-700" },
  PARTIAL: { label: "پرداخت جزئی", className: "bg-amber-50 text-amber-700" },
  PAID: { label: "پرداخت‌شده", className: "bg-emerald-50 text-emerald-700" },
  REFUNDED: { label: "بازپرداخت‌شده", className: "bg-slate-100 text-slate-600" },
};

export const fulfillmentMeta: Record<string, { label: string; className: string }> = {
  NEW: { label: "جدید", className: "bg-sky-50 text-sky-700" },
  PREPARING: { label: "در حال آماده‌سازی", className: "bg-amber-50 text-amber-700" },
  SHIPPED: { label: "ارسال‌شده", className: "bg-indigo-50 text-indigo-700" },
  DELIVERED: { label: "تحویل‌شده", className: "bg-emerald-50 text-emerald-700" },
  CANCELLED: { label: "لغوشده", className: "bg-red-50 text-red-700" },
};

export const fulfillmentEditOptions = [
  { value: "NEW", label: "جدید" },
  { value: "PREPARING", label: "در حال آماده‌سازی" },
  { value: "SHIPPED", label: "ارسال‌شده" },
  { value: "DELIVERED", label: "تحویل‌شده" },
] as const;

export const movementTypeLabels: Record<string, string> = {
  SALE_OUT: "خروج فروش",
  ORDER_CANCEL_IN: "بازگشت لغو سفارش",
  PURCHASE_IN: "ورود از سفارش خرید",
  MANUAL_ADJUST: "اصلاح دستی",
};

export const webhookSourceLabels: Record<string, string> = {
  INSTAGRAM: "اینستاگرام",
  WHATSAPP: "واتساپ",
  TELEGRAM: "تلگرام",
  WEB: "وب‌سایت",
};

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/** Parses a non-negative Toman input for client-side preview only. */
export function parseAmountInput(value: string): bigint | null {
  const normalized = value
    .trim()
    .replace(/[۰-۹]/g, (character) =>
      String(PERSIAN_DIGITS.indexOf(character)),
    )
    .replace(/[٠-٩]/g, (character) =>
      String(ARABIC_DIGITS.indexOf(character)),
    )
    .replace(/[,\s\u066c\u060c]/g, "");

  if (!/^\d+$/.test(normalized)) {
    return null;
  }

  try {
    return BigInt(normalized);
  } catch {
    return null;
  }
}

export function parseOptionalAmountInput(value: string): bigint | null {
  if (!value.trim()) return 0n;
  return parseAmountInput(value);
}

export function generateWebhookEventId(): string {
  return `sim-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function toNonNegativeBigInt(value: string | undefined | null): bigint {
  try {
    return BigInt(value ?? "0");
  } catch {
    return 0n;
  }
}
