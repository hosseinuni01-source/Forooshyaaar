export type FinancePeriodValue = "7" | "30" | "90" | "all";

export type ExpenseCategory =
  | "PACKAGING"
  | "SHIPPING"
  | "ADS"
  | "RENT"
  | "SALARY"
  | "OTHER";

export type Expense = {
  id: string;
  category: ExpenseCategory;
  title: string;
  amount: string;
  incurredAt: string;
  notes: string | null;
  createdAt: string;
};

export type CategoryBreakdownItem = {
  category: ExpenseCategory;
  total: string;
  count: number;
};

export type Receivable = {
  id: string;
  orderNumber: string;
  customer: { id: string; fullName: string; phone: string | null };
  paymentStatus: string;
  totalAmount: string;
  paidAmount: string;
  remaining: string;
  createdAt: string;
};

export type FinanceSummary = {
  grossSales: string;
  shippingCollected: string;
  cogs: string;
  grossProfit: string;
  totalExpenses: string;
  netProfit: string;
  paidTotal: string;
  unpaidTotal: string;
  period: { days: string; from: string | null; to: string | null };
  categoryBreakdown: CategoryBreakdownItem[];
  receivables: Receivable[];
};

export const expenseCategoryLabels: Record<ExpenseCategory, string> = {
  PACKAGING: "بسته‌بندی",
  SHIPPING: "ارسال",
  ADS: "تبلیغات",
  RENT: "اجاره",
  SALARY: "حقوق",
  OTHER: "سایر",
};

export const expenseCategories: ExpenseCategory[] = [
  "PACKAGING",
  "SHIPPING",
  "ADS",
  "RENT",
  "SALARY",
  "OTHER",
];

export const periodOptions: Array<{
  value: FinancePeriodValue;
  label: string;
}> = [
  { value: "7", label: "۷ روز" },
  { value: "30", label: "۳۰ روز" },
  { value: "90", label: "۹۰ روز" },
  { value: "all", label: "همه" },
];
