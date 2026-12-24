import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "../src/generated/prisma/client";
import type {
  ExpenseCategory,
  FulfillmentStatus,
  OrderChannel,
  PaymentStatus,
  PlanTier,
  PurchaseStatus,
  UserRole,
} from "../src/generated/prisma/client";
import { hashPassword, verifyPassword } from "../src/lib/password";

type Tx = Prisma.TransactionClient;

type VariantTemplate = {
  id: string;
  sku: string;
  title: string;
  attributes: Record<string, string>;
  buyPrice: bigint;
  salePrice: bigint;
  baseStock: number;
  minStock: number;
};

type ProductTemplate = {
  id: string;
  name: string;
  description: string;
  category: string;
  unit: string;
  variants: VariantTemplate[];
};

type CustomerTemplate = {
  id: string;
  fullName: string;
  phone: string;
  address: string;
  notes: string | null;
};

type SupplierTemplate = {
  id: string;
  name: string;
  phone: string;
  contactInfo: string;
  notes: string;
};

type ExpenseTemplate = {
  id: string;
  category: ExpenseCategory;
  title: string;
  amount: bigint;
  daysAgo: number;
  notes: string;
};

type ShopConfig = {
  key: string;
  id: string;
  name: string;
  businessType: string;
  planTier: PlanTier;
  maxProducts: number;
  maxMonthlyOrders: number;
  orderPrefix: string;
  owner: { id: string; fullName: string; email: string };
  categories: string[];
  products: ProductTemplate[];
  customers: CustomerTemplate[];
  suppliers: SupplierTemplate[];
  expenses: ExpenseTemplate[];
};

type OrderLineDraft = {
  id: string;
  variant: VariantTemplate;
  quantity: number;
  unitSalePriceSnapshot: bigint;
  unitCostPriceSnapshot: bigint;
  lineTotal: bigint;
};

type OrderDraft = {
  id: string;
  customerId: string;
  orderNumber: string;
  channel: OrderChannel;
  paymentStatus: PaymentStatus;
  paidAmount: bigint;
  paymentMethod: string | null;
  paymentReference: string | null;
  fulfillmentStatus: FulfillmentStatus;
  shippingFee: bigint;
  discountAmount: bigint;
  totalAmount: bigint;
  notes: string | null;
  createdAt: Date;
  lines: OrderLineDraft[];
};

type PurchaseOrderLineDraft = {
  id: string;
  variant: VariantTemplate;
  quantity: number;
  unitCost: bigint;
  lineTotal: bigint;
};

type PurchaseOrderDraft = {
  id: string;
  supplierId: string;
  status: PurchaseStatus;
  extraCost: bigint;
  totalCost: bigint;
  receivedAt: Date | null;
  notes: string;
  createdAt: Date;
  lines: PurchaseOrderLineDraft[];
};

const DAY_MS = 24 * 60 * 60 * 1000;
const now = new Date();

function daysAgo(days: number, offsetHours = 0): Date {
  return new Date(now.getTime() - days * DAY_MS - offsetHours * 60 * 60 * 1000);
}

const shopConfigs: ShopConfig[] = [
  {
    key: "parsian",
    id: "shop_parsian_digital",
    name: "تک‌شاپ پارسیان",
    businessType: "لوازم دیجیتال و جانبی",
    planTier: "FREE",
    maxProducts: 30,
    maxMonthlyOrders: 50,
    orderPrefix: "PARS",
    owner: {
      id: "user_parsian_owner",
      fullName: "آرش صادقی",
      email: "owner@parsian.demo",
    },
    categories: ["موبایل", "ذخیره‌سازی", "لوازم جانبی"],
    products: [
      {
        id: "parsian_prod_a55",
        name: "گوشی موبایل سامسونگ Galaxy A55",
        description: "گوشی میان‌رده سامسونگ با صفحه‌نمایش Super AMOLED",
        category: "موبایل",
        unit: "عدد",
        variants: [
          {
            id: "parsian_var_a55_128_blk",
            sku: "PARS-PH-A55-128-BLK",
            title: "گلکسی A55 128 گیگابایت مشکی",
            attributes: {
              رنگ: "مشکی",
              ظرفیت: "۱۲۸ گیگابایت",
              گارانتی: "۱۸ ماه شرکتی",
            },
            buyPrice: 14_500_000n,
            salePrice: 16_200_000n,
            baseStock: 14,
            minStock: 3,
          },
          {
            id: "parsian_var_a55_256_blu",
            sku: "PARS-PH-A55-256-BLU",
            title: "گلکسی A55 256 گیگابایت آبی",
            attributes: {
              رنگ: "آبی",
              ظرفیت: "۲۵۶ گیگابایت",
              گارانتی: "۱۸ ماه شرکتی",
            },
            buyPrice: 16_800_000n,
            salePrice: 18_500_000n,
            baseStock: 10,
            minStock: 2,
          },
        ],
      },
      {
        id: "parsian_prod_note13",
        name: "گوشی موبایل شیائومی Redmi Note 13",
        description: "گوشی خوش‌قیمت شیائومی با دوربین ۱۰۸ مگاپیکسل",
        category: "موبایل",
        unit: "عدد",
        variants: [
          {
            id: "parsian_var_note13_128_blk",
            sku: "PARS-PH-NOTE13-128-BLK",
            title: "ردمی نوت ۱۳ 128 گیگابایت مشکی",
            attributes: {
              رنگ: "مشکی",
              ظرفیت: "۱۲۸ گیگابایت",
              گارانتی: "۱۲ ماه شرکتی",
            },
            buyPrice: 8_200_000n,
            salePrice: 9_450_000n,
            baseStock: 20,
            minStock: 4,
          },
          {
            id: "parsian_var_note13_256_grn",
            sku: "PARS-PH-NOTE13-256-GRN",
            title: "ردمی نوت ۱۳ 256 گیگابایت سبز",
            attributes: {
              رنگ: "سبز",
              ظرفیت: "۲۵۶ گیگابایت",
              گارانتی: "۱۲ ماه شرکتی",
            },
            buyPrice: 9_400_000n,
            salePrice: 10_800_000n,
            baseStock: 12,
            minStock: 3,
          },
        ],
      },
      {
        id: "parsian_prod_ssd_t7",
        name: "حافظه SSD سامسونگ T7",
        description: "حافظه اس‌اس‌دی پرتابل پرسرعت با رابط USB 3.2",
        category: "ذخیره‌سازی",
        unit: "عدد",
        variants: [
          {
            id: "parsian_var_ssd_500_gry",
            sku: "PARS-SSD-T7-500-GRY",
            title: "سامسونگ T7 ظرفیت ۵۰۰ گیگابایت خاکستری",
            attributes: {
              رنگ: "خاکستری",
              ظرفیت: "۵۰۰ گیگابایت",
              گارانتی: "۲۴ ماه شرکتی",
            },
            buyPrice: 3_100_000n,
            salePrice: 3_650_000n,
            baseStock: 18,
            minStock: 4,
          },
          {
            id: "parsian_var_ssd_1tb_gry",
            sku: "PARS-SSD-T7-1TB-GRY",
            title: "سامسونگ T7 ظرفیت ۱ ترابایت خاکستری",
            attributes: {
              رنگ: "خاکستری",
              ظرفیت: "۱ ترابایت",
              گارانتی: "۲۴ ماه شرکتی",
            },
            buyPrice: 5_200_000n,
            salePrice: 6_100_000n,
            baseStock: 11,
            minStock: 3,
          },
        ],
      },
      {
        id: "parsian_prod_hdd_wd",
        name: "هارد اکسترنال وسترن دیجیتال",
        description: "هارد اکسترنال قابل حمل Western Digital",
        category: "ذخیره‌سازی",
        unit: "عدد",
        variants: [
          {
            id: "parsian_var_hdd_1tb_blk",
            sku: "PARS-HDD-WD-1TB-BLK",
            title: "هارد اکسترنال WD ظرفیت ۱ ترابایت مشکی",
            attributes: {
              رنگ: "مشکی",
              ظرفیت: "۱ ترابایت",
              گارانتی: "۱۲ ماه شرکتی",
            },
            buyPrice: 3_800_000n,
            salePrice: 4_450_000n,
            baseStock: 15,
            minStock: 3,
          },
          {
            id: "parsian_var_hdd_2tb_blk",
            sku: "PARS-HDD-WD-2TB-BLK",
            title: "هارد اکسترنال WD ظرفیت ۲ ترابایت مشکی",
            attributes: {
              رنگ: "مشکی",
              ظرفیت: "۲ ترابایت",
              گارانتی: "۱۲ ماه شرکتی",
            },
            buyPrice: 6_100_000n,
            salePrice: 7_100_000n,
            baseStock: 9,
            minStock: 2,
          },
        ],
      },
      {
        id: "parsian_prod_powerbank",
        name: "پاوربانک انکر Anker PowerCore",
        description: "پاوربانک پرظرفیت انکر با شارژ سریع",
        category: "لوازم جانبی",
        unit: "عدد",
        variants: [
          {
            id: "parsian_var_pb_10000_blk",
            sku: "PARS-PB-ANK-10000-BLK",
            title: "پاوربانک انکر ۱۰۰۰۰ میلی‌آمپرساعت مشکی",
            attributes: {
              رنگ: "مشکی",
              ظرفیت: "۱۰۰۰۰ میلی‌آمپرساعت",
              گارانتی: "۱۸ ماه شرکتی",
            },
            buyPrice: 1_350_000n,
            salePrice: 1_650_000n,
            baseStock: 30,
            minStock: 5,
          },
          {
            id: "parsian_var_pb_20000_wht",
            sku: "PARS-PB-ANK-20000-WHT",
            title: "پاوربانک انکر ۲۰۰۰۰ میلی‌آمپرساعت سفید",
            attributes: {
              رنگ: "سفید",
              ظرفیت: "۲۰۰۰۰ میلی‌آمپرساعت",
              گارانتی: "۱۸ ماه شرکتی",
            },
            buyPrice: 2_100_000n,
            salePrice: 2_550_000n,
            baseStock: 22,
            minStock: 4,
          },
        ],
      },
      {
        id: "parsian_prod_headphone",
        name: "هدفون بی‌سیم انکر Soundcore Q30",
        description: "هدفون بی‌سیم با نویز کنسلینگ فعال",
        category: "لوازم جانبی",
        unit: "عدد",
        variants: [
          {
            id: "parsian_var_hp_q30_blk",
            sku: "PARS-HP-ANK-Q30-BLK",
            title: "هدفون انکر Q30 مشکی",
            attributes: {
              رنگ: "مشکی",
              ظرفیت: "باتری ۴۰ ساعت",
              گارانتی: "۱۸ ماه شرکتی",
            },
            buyPrice: 2_600_000n,
            salePrice: 3_150_000n,
            baseStock: 16,
            minStock: 3,
          },
          {
            id: "parsian_var_hp_q30_blu",
            sku: "PARS-HP-ANK-Q30-BLU",
            title: "هدفون انکر Q30 آبی",
            attributes: {
              رنگ: "آبی",
              ظرفیت: "باتری ۴۰ ساعت",
              گارانتی: "۱۸ ماه شرکتی",
            },
            buyPrice: 2_600_000n,
            salePrice: 3_150_000n,
            baseStock: 13,
            minStock: 3,
          },
        ],
      },
    ],
    customers: [
      {
        id: "parsian_cust_1",
        fullName: "علی رضایی",
        phone: "09121000001",
        address: "تهران، سعادت‌آباد، خیابان علامه شمالی",
        notes: "مشتری وفادار",
      },
      {
        id: "parsian_cust_2",
        fullName: "مریم احمدی",
        phone: "09122000002",
        address: "تهران، ونک، خیابان گاندی",
        notes: null,
      },
      {
        id: "parsian_cust_3",
        fullName: "حسین کریمی",
        phone: "09123000003",
        address: "کرج، عظیمیه، بلوار اصلی",
        notes: "ارسال با پیک",
      },
      {
        id: "parsian_cust_4",
        fullName: "فاطمه موسوی",
        phone: "09124000004",
        address: "اصفهان، خیابان چهارباغ بالا",
        notes: null,
      },
      {
        id: "parsian_cust_5",
        fullName: "رضا قاسمی",
        phone: "09125000005",
        address: "مشهد، بلوار وکیل‌آباد",
        notes: null,
      },
      {
        id: "parsian_cust_6",
        fullName: "نگار حسینی",
        phone: "09126000006",
        address: "تهران، نیاوران، خیابان شهید باهنر",
        notes: "بسته‌بندی هدیه",
      },
      {
        id: "parsian_cust_7",
        fullName: "امیر جعفری",
        phone: "09127000007",
        address: "شیراز، بلوار معالی‌آباد",
        notes: null,
      },
      {
        id: "parsian_cust_8",
        fullName: "سارا محمدی",
        phone: "09128000008",
        address: "تبریز، خیابان ولیعصر",
        notes: null,
      },
    ],
    suppliers: [
      {
        id: "parsian_sup_1",
        name: "شرکت پخش آرین موبایل",
        phone: "02188770001",
        contactInfo: "info@arianmobile.example",
        notes: "تأمین‌کننده اصلی گوشی‌های سامسونگ و شیائومی",
      },
      {
        id: "parsian_sup_2",
        name: "بازرگانی دیجیتال پارس",
        phone: "02188770002",
        contactInfo: "sales@parsdigital.example",
        notes: "لوازم جانبی و تجهیزات ذخیره‌سازی",
      },
    ],
    expenses: [
      {
        id: "parsian_exp_1",
        category: "PACKAGING",
        title: "خرید جعبه و نایلون بسته‌بندی",
        amount: 850_000n,
        daysAgo: 38,
        notes: "خرید ماهانه از بازار",
      },
      {
        id: "parsian_exp_2",
        category: "ADS",
        title: "تبلیغات اینستاگرام",
        amount: 3_500_000n,
        daysAgo: 30,
        notes: "کمپین معرفی گوشی‌های جدید",
      },
      {
        id: "parsian_exp_3",
        category: "SHIPPING",
        title: "هزینه ارسال و پیک",
        amount: 1_250_000n,
        daysAgo: 20,
        notes: "تسویه هفتگی پیک",
      },
      {
        id: "parsian_exp_4",
        category: "RENT",
        title: "اجاره انبار",
        amount: 6_000_000n,
        daysAgo: 10,
        notes: "اجاره ماهانه انبار",
      },
    ],
  },
  {
    key: "avin",
    id: "shop_avin_fashion",
    name: "استودیو مد آوین",
    businessType: "پوشاک و اکسسوری",
    planTier: "PRO",
    maxProducts: 500,
    maxMonthlyOrders: 1000,
    orderPrefix: "AVIN",
    owner: {
      id: "user_avin_owner",
      fullName: "آوین مرادی",
      email: "owner@avin.demo",
    },
    categories: ["مانتو و پالتو", "شومیز و بلوز", "اکسسوری"],
    products: [
      {
        id: "avin_prod_manto_aram",
        name: "مانتو کتان مدل آرام",
        description: "مانتو کتان خنک با برش راحت مناسب فصل گرم",
        category: "مانتو و پالتو",
        unit: "عدد",
        variants: [
          {
            id: "avin_var_manto_m_olive",
            sku: "AVIN-MANTO-ARAM-M-OLIVE",
            title: "مانتو کتان آرام سایز M زیتونی",
            attributes: {
              سایز: "M",
              رنگ: "زیتونی",
              جنس: "کتان",
            },
            buyPrice: 980_000n,
            salePrice: 1_480_000n,
            baseStock: 18,
            minStock: 4,
          },
          {
            id: "avin_var_manto_l_cream",
            sku: "AVIN-MANTO-ARAM-L-CREAM",
            title: "مانتو کتان آرام سایز L کرم",
            attributes: {
              سایز: "L",
              رنگ: "کرم",
              جنس: "کتان",
            },
            buyPrice: 980_000n,
            salePrice: 1_480_000n,
            baseStock: 12,
            minStock: 3,
          },
        ],
      },
      {
        id: "avin_prod_coat_wool",
        name: "پالتو پشمی زمستانه",
        description: "پالتو بلند پشمی با کیفیت دوخت بالا",
        category: "مانتو و پالتو",
        unit: "عدد",
        variants: [
          {
            id: "avin_var_coat_m_blk",
            sku: "AVIN-COAT-WOOL-M-BLK",
            title: "پالتو پشمی زمستانه سایز M مشکی",
            attributes: {
              سایز: "M",
              رنگ: "مشکی",
              جنس: "پشم",
            },
            buyPrice: 2_300_000n,
            salePrice: 3_450_000n,
            baseStock: 10,
            minStock: 2,
          },
          {
            id: "avin_var_coat_l_brn",
            sku: "AVIN-COAT-WOOL-L-BRN",
            title: "پالتو پشمی زمستانه سایز L قهوه‌ای",
            attributes: {
              سایز: "L",
              رنگ: "قهوه‌ای",
              جنس: "پشم",
            },
            buyPrice: 2_300_000n,
            salePrice: 3_450_000n,
            baseStock: 8,
            minStock: 2,
          },
        ],
      },
      {
        id: "avin_prod_shirt_silk",
        name: "شومیز ابریشمی",
        description: "شومیز نیمه‌آستین با پارچه ابریشمی مات",
        category: "شومیز و بلوز",
        unit: "عدد",
        variants: [
          {
            id: "avin_var_shirt_m_wht",
            sku: "AVIN-SHIRT-SILK-M-WHITE",
            title: "شومیز ابریشمی سایز M سفید",
            attributes: {
              سایز: "M",
              رنگ: "سفید",
              جنس: "ابریشم",
            },
            buyPrice: 1_100_000n,
            salePrice: 1_750_000n,
            baseStock: 20,
            minStock: 4,
          },
          {
            id: "avin_var_shirt_l_blu",
            sku: "AVIN-SHIRT-SILK-L-BLUE",
            title: "شومیز ابریشمی سایز L آبی",
            attributes: {
              سایز: "L",
              رنگ: "آبی",
              جنس: "ابریشم",
            },
            buyPrice: 1_100_000n,
            salePrice: 1_750_000n,
            baseStock: 14,
            minStock: 3,
          },
        ],
      },
      {
        id: "avin_prod_knit_blouse",
        name: "بلوز بافت زنانه",
        description: "بلوز بافت نرم و سبک مناسب استفاده روزمره",
        category: "شومیز و بلوز",
        unit: "عدد",
        variants: [
          {
            id: "avin_var_knit_m_pink",
            sku: "AVIN-KNIT-M-PINK",
            title: "بلوز بافت سایز M صورتی",
            attributes: {
              سایز: "M",
              رنگ: "صورتی",
              جنس: "بافت",
            },
            buyPrice: 850_000n,
            salePrice: 1_290_000n,
            baseStock: 16,
            minStock: 4,
          },
          {
            id: "avin_var_knit_l_khk",
            sku: "AVIN-KNIT-L-KHAKI",
            title: "بلوز بافت سایز L خاکی",
            attributes: {
              سایز: "L",
              رنگ: "خاکی",
              جنس: "بافت",
            },
            buyPrice: 850_000n,
            salePrice: 1_290_000n,
            baseStock: 11,
            minStock: 3,
          },
        ],
      },
      {
        id: "avin_prod_scarf_cotton",
        name: "شال نخی تابستانی",
        description: "شال سبک نخی با طرح ساده",
        category: "اکسسوری",
        unit: "عدد",
        variants: [
          {
            id: "avin_var_scarf_green",
            sku: "AVIN-SCARF-COT-FS-GREEN",
            title: "شال نخی فری‌سایز سبز",
            attributes: {
              سایز: "فری‌سایز",
              رنگ: "سبز",
              جنس: "نخ",
            },
            buyPrice: 280_000n,
            salePrice: 490_000n,
            baseStock: 30,
            minStock: 6,
          },
          {
            id: "avin_var_scarf_beige",
            sku: "AVIN-SCARF-COT-FS-BEIGE",
            title: "شال نخی فری‌سایز بژ",
            attributes: {
              سایز: "فری‌سایز",
              رنگ: "بژ",
              جنس: "نخ",
            },
            buyPrice: 280_000n,
            salePrice: 490_000n,
            baseStock: 26,
            minStock: 6,
          },
        ],
      },
      {
        id: "avin_prod_bag_leather",
        name: "کیف دوشی چرم طبیعی",
        description: "کیف دوشی چرم با بند قابل تنظیم",
        category: "اکسسوری",
        unit: "عدد",
        variants: [
          {
            id: "avin_var_bag_m_brn",
            sku: "AVIN-BAG-LTH-M-BROWN",
            title: "کیف دوشی چرم سایز متوسط قهوه‌ای",
            attributes: {
              سایز: "متوسط",
              رنگ: "قهوه‌ای",
              جنس: "چرم",
            },
            buyPrice: 1_850_000n,
            salePrice: 2_750_000n,
            baseStock: 12,
            minStock: 3,
          },
          {
            id: "avin_var_bag_l_blk",
            sku: "AVIN-BAG-LTH-L-BLACK",
            title: "کیف دوشی چرم سایز بزرگ مشکی",
            attributes: {
              سایز: "بزرگ",
              رنگ: "مشکی",
              جنس: "چرم",
            },
            buyPrice: 2_050_000n,
            salePrice: 3_050_000n,
            baseStock: 9,
            minStock: 2,
          },
        ],
      },
    ],
    customers: [
      {
        id: "avin_cust_1",
        fullName: "نازنین شریفی",
        phone: "09122000011",
        address: "تهران، جردن، خیابان آفریقا",
        notes: "علاقه‌مند به رنگ‌های خنثی",
      },
      {
        id: "avin_cust_2",
        fullName: "پریسا رستمی",
        phone: "09122000012",
        address: "تهران، شهرک غرب، بلوار دادمان",
        notes: null,
      },
      {
        id: "avin_cust_3",
        fullName: "الهه کاظمی",
        phone: "09122000013",
        address: "کرج، جهانشهر، میدان اصلی",
        notes: null,
      },
      {
        id: "avin_cust_4",
        fullName: "مهسا توکلی",
        phone: "09122000014",
        address: "اصفهان، مرداویج، خیابان اصلی",
        notes: "سایز L",
      },
      {
        id: "avin_cust_5",
        fullName: "شیرین امینی",
        phone: "09122000015",
        address: "شیراز، قصردشت، خیابان اصلی",
        notes: null,
      },
      {
        id: "avin_cust_6",
        fullName: "لیلا نعمتی",
        phone: "09122000016",
        address: "تهران، شریعتی، خیابان میرداماد",
        notes: "ارسال هدیه",
      },
      {
        id: "avin_cust_7",
        fullName: "آیدا فرهادی",
        phone: "09122000017",
        address: "رشت، گلسار، بلوار اصلی",
        notes: null,
      },
      {
        id: "avin_cust_8",
        fullName: "رؤیا صادقی",
        phone: "09122000018",
        address: "تهران، پاسداران، خیابان گلستان",
        notes: null,
      },
    ],
    suppliers: [
      {
        id: "avin_sup_1",
        name: "نسیم تولید پوشاک",
        phone: "02166770001",
        contactInfo: "orders@nasimgarment.example",
        notes: "تولیدکننده مانتو و شومیز",
      },
      {
        id: "avin_sup_2",
        name: "بازار عمده چرم تهران",
        phone: "02166770002",
        contactInfo: "wholesale@leathermarket.example",
        notes: "تأمین‌کننده کیف و اکسسوری چرم",
      },
    ],
    expenses: [
      {
        id: "avin_exp_1",
        category: "PACKAGING",
        title: "خرید کیسه پارچه‌ای و جعبه لباس",
        amount: 620_000n,
        daysAgo: 35,
        notes: "بسته‌بندی برند",
      },
      {
        id: "avin_exp_2",
        category: "ADS",
        title: "همکاری تبلیغاتی با پیج‌های مد",
        amount: 4_200_000n,
        daysAgo: 26,
        notes: "کمپین کالکشن پاییزه",
      },
      {
        id: "avin_exp_3",
        category: "SALARY",
        title: "دستمزد خیاط و اتوکار",
        amount: 5_500_000n,
        daysAgo: 15,
        notes: "تولید سری جدید مانتو",
      },
      {
        id: "avin_exp_4",
        category: "RENT",
        title: "اجاره استودیو",
        amount: 8_000_000n,
        daysAgo: 8,
        notes: "اجاره ماهانه استودیو",
      },
    ],
  },
];

const channels: OrderChannel[] = [
  "INSTAGRAM",
  "WHATSAPP",
  "TELEGRAM",
  "WEB",
];

const paymentStatuses: PaymentStatus[] = [
  "PAID",
  "UNPAID",
  "PARTIAL",
  "PAID",
];

const fulfillmentStatuses: FulfillmentStatus[] = [
  "DELIVERED",
  "SHIPPED",
  "PREPARING",
  "NEW",
  "CANCELLED",
];

const paymentMethods = ["کارت به کارت", "درگاه پرداخت", "نقدی"];

function buildOrderDrafts(config: ShopConfig): OrderDraft[] {
  const variants = config.products.flatMap((product) => product.variants);
  const orders: OrderDraft[] = [];

  for (let index = 0; index < 20; index += 1) {
    const lineCount = 1 + (index % 3);
    const lines: OrderLineDraft[] = [];

    for (let lineIndex = 0; lineIndex < lineCount; lineIndex += 1) {
      const variant =
        variants[(index * 2 + lineIndex * 5) % variants.length];
      const quantity = 1 + ((index + lineIndex) % 3);
      const lineTotal = variant.salePrice * BigInt(quantity);

      lines.push({
        id: `${config.key}_order_item_${index + 1}_${lineIndex + 1}`,
        variant,
        quantity,
        unitSalePriceSnapshot: variant.salePrice,
        unitCostPriceSnapshot: variant.buyPrice,
        lineTotal,
      });
    }

    const fulfillmentStatus =
      fulfillmentStatuses[index % fulfillmentStatuses.length];
    const paymentStatus =
      fulfillmentStatus === "CANCELLED"
        ? "REFUNDED"
        : paymentStatuses[index % paymentStatuses.length];
    const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0n);
    const shippingFee = [45_000n, 0n, 60_000n, 80_000n][index % 4];
    const discountAmount =
      index % 3 === 0 ? BigInt(50_000 * ((index % 4) + 1)) : 0n;
    const totalAmount = subtotal + shippingFee - discountAmount;

    let paidAmount = 0n;
    if (paymentStatus === "PAID" || paymentStatus === "REFUNDED") {
      paidAmount = totalAmount;
    } else if (paymentStatus === "PARTIAL") {
      paidAmount = totalAmount / 2n;
    }

    const orderNumber = `${config.orderPrefix}-${1001 + index}`;
    const days = 44 - Math.floor((index * 44) / 19);
    const createdAt = daysAgo(days, index % 6);

    orders.push({
      id: `${config.key}_order_${index + 1}`,
      customerId: config.customers[index % config.customers.length].id,
      orderNumber,
      channel: channels[index % channels.length],
      paymentStatus,
      paidAmount,
      paymentMethod: paidAmount > 0n ? paymentMethods[index % 3] : null,
      paymentReference:
        paidAmount > 0n ? `PAY-${orderNumber}` : null,
      fulfillmentStatus,
      shippingFee,
      discountAmount,
      totalAmount,
      notes:
        index % 4 === 0 ? "مشتری درخواست بسته‌بندی هدیه دارد." : null,
      createdAt,
      lines,
    });
  }

  return orders;
}

function buildPurchaseOrderDrafts(config: ShopConfig): PurchaseOrderDraft[] {
  const variants = config.products.flatMap((product) => product.variants);
  const definitions = [
    {
      id: `${config.key}_po_1`,
      supplierId: config.suppliers[0].id,
      extraCost: 250_000n,
      daysAgoCreated: 40,
      daysAgoReceived: 38,
      notes: "تأمین موجودی ابتدای دوره",
      lines: [
        { variantIndex: 0, quantity: 8 },
        { variantIndex: 2, quantity: 10 },
      ],
    },
    {
      id: `${config.key}_po_2`,
      supplierId: config.suppliers[1].id,
      extraCost: 150_000n,
      daysAgoCreated: 25,
      daysAgoReceived: 23,
      notes: "تکمیل موجودی پرفروش‌ها",
      lines: [
        { variantIndex: 4, quantity: 12 },
        { variantIndex: 8, quantity: 15 },
      ],
    },
  ];

  return definitions.map((definition) => {
    const lines: PurchaseOrderLineDraft[] = definition.lines.map(
      (line, lineIndex) => {
        const variant = variants[line.variantIndex];
        const lineTotal = variant.buyPrice * BigInt(line.quantity);

        return {
          id: `${definition.id}_item_${lineIndex + 1}`,
          variant,
          quantity: line.quantity,
          unitCost: variant.buyPrice,
          lineTotal,
        };
      },
    );
    const totalCost =
      lines.reduce((sum, line) => sum + line.lineTotal, 0n) +
      definition.extraCost;

    return {
      id: definition.id,
      supplierId: definition.supplierId,
      status: "RECEIVED",
      extraCost: definition.extraCost,
      totalCost,
      receivedAt: daysAgo(definition.daysAgoReceived),
      notes: definition.notes,
      createdAt: daysAgo(definition.daysAgoCreated),
      lines,
    };
  });
}

function computeFinalStock(
  config: ShopConfig,
  orders: OrderDraft[],
  purchaseOrders: PurchaseOrderDraft[],
): Map<string, number> {
  const variants = config.products.flatMap((product) => product.variants);
  const stock = new Map(
    variants.map((variant) => [variant.id, variant.baseStock]),
  );

  for (const purchaseOrder of purchaseOrders) {
    if (purchaseOrder.status !== "RECEIVED") {
      continue;
    }

    for (const line of purchaseOrder.lines) {
      stock.set(
        line.variant.id,
        (stock.get(line.variant.id) ?? 0) + line.quantity,
      );
    }
  }

  for (const order of orders) {
    for (const line of order.lines) {
      stock.set(
        line.variant.id,
        (stock.get(line.variant.id) ?? 0) - line.quantity,
      );
    }

    if (order.fulfillmentStatus === "CANCELLED") {
      for (const line of order.lines) {
        stock.set(
          line.variant.id,
          (stock.get(line.variant.id) ?? 0) + line.quantity,
        );
      }
    }
  }

  return stock;
}

async function upsertUser(
  tx: Tx,
  data: {
    email: string;
    fullName: string;
    password: string;
    role: UserRole;
    shopId: string | null;
  },
) {
  const existing = await tx.user.findUnique({
    where: { email: data.email },
    select: { passwordHash: true },
  });

  const passwordHash =
    existing && verifyPassword(data.password, existing.passwordHash)
      ? existing.passwordHash
      : hashPassword(data.password);

  return tx.user.upsert({
    where: { email: data.email },
    update: {
      fullName: data.fullName,
      role: data.role,
      shopId: data.shopId,
      passwordHash,
    },
    create: {
      email: data.email,
      fullName: data.fullName,
      role: data.role,
      shopId: data.shopId,
      passwordHash,
    },
    select: { id: true, email: true },
  });
}

async function seedShop(
  tx: Tx,
  config: ShopConfig,
  ownerPassword: string,
) {
  const shop = await tx.shop.upsert({
    where: { id: config.id },
    update: {
      name: config.name,
      businessType: config.businessType,
      planTier: config.planTier,
      status: "ACTIVE",
      maxProducts: config.maxProducts,
      maxMonthlyOrders: config.maxMonthlyOrders,
    },
    create: {
      id: config.id,
      name: config.name,
      businessType: config.businessType,
      planTier: config.planTier,
      status: "ACTIVE",
      maxProducts: config.maxProducts,
      maxMonthlyOrders: config.maxMonthlyOrders,
    },
    select: { id: true },
  });

  const owner = await upsertUser(tx, {
    email: config.owner.email,
    fullName: config.owner.fullName,
    password: ownerPassword,
    role: "SHOP_OWNER",
    shopId: shop.id,
  });

  const categoryIds = new Map<string, string>();

  for (const [index, categoryName] of config.categories.entries()) {
    const categoryId = `${config.key}_cat_${index + 1}`;
    const category = await tx.category.upsert({
      where: {
        shopId_name: { shopId: shop.id, name: categoryName },
      },
      update: {},
      create: {
        id: categoryId,
        shopId: shop.id,
        name: categoryName,
      },
      select: { id: true },
    });

    categoryIds.set(categoryName, category.id);
  }

  const orders = buildOrderDrafts(config);
  const purchaseOrders = buildPurchaseOrderDrafts(config);
  const finalStock = computeFinalStock(config, orders, purchaseOrders);

  for (const product of config.products) {
    const categoryId = categoryIds.get(product.category);

    if (!categoryId) {
      throw new Error(`Unknown category "${product.category}" for ${product.id}`);
    }

    await tx.product.upsert({
      where: { id: product.id },
      update: {
        shopId: shop.id,
        categoryId,
        name: product.name,
        description: product.description,
        unit: product.unit,
        isActive: true,
      },
      create: {
        id: product.id,
        shopId: shop.id,
        categoryId,
        name: product.name,
        description: product.description,
        unit: product.unit,
        isActive: true,
      },
    });

    for (const variant of product.variants) {
      await tx.productVariant.upsert({
        where: {
          shopId_sku: { shopId: shop.id, sku: variant.sku },
        },
        update: {
          productId: product.id,
          title: variant.title,
          attributes: variant.attributes,
          buyPrice: variant.buyPrice,
          salePrice: variant.salePrice,
          stock: finalStock.get(variant.id) ?? 0,
          minStock: variant.minStock,
        },
        create: {
          id: variant.id,
          shopId: shop.id,
          productId: product.id,
          sku: variant.sku,
          title: variant.title,
          attributes: variant.attributes,
          buyPrice: variant.buyPrice,
          salePrice: variant.salePrice,
          stock: finalStock.get(variant.id) ?? 0,
          minStock: variant.minStock,
        },
      });
    }
  }

  for (const customer of config.customers) {
    await tx.customer.upsert({
      where: { id: customer.id },
      update: {
        shopId: shop.id,
        fullName: customer.fullName,
        phone: customer.phone,
        address: customer.address,
        notes: customer.notes,
      },
      create: {
        id: customer.id,
        shopId: shop.id,
        fullName: customer.fullName,
        phone: customer.phone,
        address: customer.address,
        notes: customer.notes,
      },
    });
  }

  for (const supplier of config.suppliers) {
    await tx.supplier.upsert({
      where: { id: supplier.id },
      update: {
        shopId: shop.id,
        name: supplier.name,
        phone: supplier.phone,
        contactInfo: supplier.contactInfo,
        notes: supplier.notes,
      },
      create: {
        id: supplier.id,
        shopId: shop.id,
        name: supplier.name,
        phone: supplier.phone,
        contactInfo: supplier.contactInfo,
        notes: supplier.notes,
      },
    });
  }

  for (const purchaseOrder of purchaseOrders) {
    await tx.purchaseOrder.upsert({
      where: { id: purchaseOrder.id },
      update: {
        shopId: shop.id,
        supplierId: purchaseOrder.supplierId,
        status: purchaseOrder.status,
        extraCost: purchaseOrder.extraCost,
        totalCost: purchaseOrder.totalCost,
        receivedAt: purchaseOrder.receivedAt,
        notes: purchaseOrder.notes,
        createdAt: purchaseOrder.createdAt,
      },
      create: {
        id: purchaseOrder.id,
        shopId: shop.id,
        supplierId: purchaseOrder.supplierId,
        status: purchaseOrder.status,
        extraCost: purchaseOrder.extraCost,
        totalCost: purchaseOrder.totalCost,
        receivedAt: purchaseOrder.receivedAt,
        notes: purchaseOrder.notes,
        createdAt: purchaseOrder.createdAt,
      },
    });

    for (const line of purchaseOrder.lines) {
      await tx.purchaseOrderItem.upsert({
        where: { id: line.id },
        update: {
          shopId: shop.id,
          purchaseOrderId: purchaseOrder.id,
          variantId: line.variant.id,
          quantity: line.quantity,
          unitCost: line.unitCost,
          lineTotal: line.lineTotal,
        },
        create: {
          id: line.id,
          shopId: shop.id,
          purchaseOrderId: purchaseOrder.id,
          variantId: line.variant.id,
          quantity: line.quantity,
          unitCost: line.unitCost,
          lineTotal: line.lineTotal,
        },
      });

      if (purchaseOrder.status === "RECEIVED") {
        await tx.inventoryMovement.upsert({
          where: { id: `${line.id}_purchase_in` },
          update: {
            shopId: shop.id,
            variantId: line.variant.id,
            type: "PURCHASE_IN",
            quantityDelta: line.quantity,
            reason: `ورود کالا از سفارش خرید ${purchaseOrder.id}`,
            referenceType: "PURCHASE_ORDER",
            referenceId: purchaseOrder.id,
            createdByUserId: owner.id,
            createdAt: purchaseOrder.receivedAt ?? purchaseOrder.createdAt,
          },
          create: {
            id: `${line.id}_purchase_in`,
            shopId: shop.id,
            variantId: line.variant.id,
            type: "PURCHASE_IN",
            quantityDelta: line.quantity,
            reason: `ورود کالا از سفارش خرید ${purchaseOrder.id}`,
            referenceType: "PURCHASE_ORDER",
            referenceId: purchaseOrder.id,
            createdByUserId: owner.id,
            createdAt: purchaseOrder.receivedAt ?? purchaseOrder.createdAt,
          },
        });
      }
    }
  }

  for (const order of orders) {
    await tx.order.upsert({
      where: {
        shopId_orderNumber: {
          shopId: shop.id,
          orderNumber: order.orderNumber,
        },
      },
      update: {
        shopId: shop.id,
        customerId: order.customerId,
        channel: order.channel,
        paymentStatus: order.paymentStatus,
        paidAmount: order.paidAmount,
        paymentMethod: order.paymentMethod,
        paymentReference: order.paymentReference,
        fulfillmentStatus: order.fulfillmentStatus,
        shippingFee: order.shippingFee,
        discountAmount: order.discountAmount,
        totalAmount: order.totalAmount,
        notes: order.notes,
        createdAt: order.createdAt,
      },
      create: {
        id: order.id,
        shopId: shop.id,
        customerId: order.customerId,
        orderNumber: order.orderNumber,
        channel: order.channel,
        paymentStatus: order.paymentStatus,
        paidAmount: order.paidAmount,
        paymentMethod: order.paymentMethod,
        paymentReference: order.paymentReference,
        fulfillmentStatus: order.fulfillmentStatus,
        shippingFee: order.shippingFee,
        discountAmount: order.discountAmount,
        totalAmount: order.totalAmount,
        notes: order.notes,
        createdAt: order.createdAt,
      },
      select: { id: true },
    });

    const orderId = order.id;

    for (const [lineIndex, line] of order.lines.entries()) {
      await tx.orderItem.upsert({
        where: { id: line.id },
        update: {
          shopId: shop.id,
          orderId,
          variantId: line.variant.id,
          quantity: line.quantity,
          unitSalePriceSnapshot: line.unitSalePriceSnapshot,
          unitCostPriceSnapshot: line.unitCostPriceSnapshot,
          lineTotal: line.lineTotal,
        },
        create: {
          id: line.id,
          shopId: shop.id,
          orderId,
          variantId: line.variant.id,
          quantity: line.quantity,
          unitSalePriceSnapshot: line.unitSalePriceSnapshot,
          unitCostPriceSnapshot: line.unitCostPriceSnapshot,
          lineTotal: line.lineTotal,
        },
      });

      const movementSuffix = `${order.id}_line_${lineIndex + 1}`;

      await tx.inventoryMovement.upsert({
        where: { id: `${movementSuffix}_sale_out` },
        update: {
          shopId: shop.id,
          variantId: line.variant.id,
          type: "SALE_OUT",
          quantityDelta: -line.quantity,
          reason: `فروش سفارش ${order.orderNumber}`,
          referenceType: "ORDER",
          referenceId: orderId,
          createdByUserId: owner.id,
          createdAt: order.createdAt,
        },
        create: {
          id: `${movementSuffix}_sale_out`,
          shopId: shop.id,
          variantId: line.variant.id,
          type: "SALE_OUT",
          quantityDelta: -line.quantity,
          reason: `فروش سفارش ${order.orderNumber}`,
          referenceType: "ORDER",
          referenceId: orderId,
          createdByUserId: owner.id,
          createdAt: order.createdAt,
        },
      });

      if (order.fulfillmentStatus === "CANCELLED") {
        await tx.inventoryMovement.upsert({
          where: { id: `${movementSuffix}_cancel_in` },
          update: {
            shopId: shop.id,
            variantId: line.variant.id,
            type: "ORDER_CANCEL_IN",
            quantityDelta: line.quantity,
            reason: `بازگشت کالای سفارش لغوشده ${order.orderNumber}`,
            referenceType: "ORDER",
            referenceId: orderId,
            createdByUserId: owner.id,
            createdAt: order.createdAt,
          },
          create: {
            id: `${movementSuffix}_cancel_in`,
            shopId: shop.id,
            variantId: line.variant.id,
            type: "ORDER_CANCEL_IN",
            quantityDelta: line.quantity,
            reason: `بازگشت کالای سفارش لغوشده ${order.orderNumber}`,
            referenceType: "ORDER",
            referenceId: orderId,
            createdByUserId: owner.id,
            createdAt: order.createdAt,
          },
        });
      }
    }
  }

  for (const expense of config.expenses) {
    await tx.expense.upsert({
      where: { id: expense.id },
      update: {
        shopId: shop.id,
        category: expense.category,
        title: expense.title,
        amount: expense.amount,
        incurredAt: daysAgo(expense.daysAgo),
        notes: expense.notes,
      },
      create: {
        id: expense.id,
        shopId: shop.id,
        category: expense.category,
        title: expense.title,
        amount: expense.amount,
        incurredAt: daysAgo(expense.daysAgo),
        notes: expense.notes,
      },
    });
  }

  return {
    shopName: shop.id,
    variants: config.products.reduce(
      (sum, product) => sum + product.variants.length,
      0,
    ),
    orders: orders.length,
  };
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required to run the seed script.");
  }

  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD;

  if (!superAdminEmail || !superAdminPassword) {
    throw new Error(
      "SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be set in the environment to seed the super admin user.",
    );
  }

  const ownerPassword =
    process.env.DEMO_OWNER_PASSWORD?.trim() || "Demo@12345";

  const adapter = new PrismaPg({ connectionString: databaseUrl });
  const prisma = new PrismaClient({ adapter });

  try {
    const summary = await prisma.$transaction(
      async (tx) => {
        await upsertUser(tx, {
          email: superAdminEmail,
          fullName: "مدیر کل مدیرفروش",
          password: superAdminPassword,
          role: "SUPER_ADMIN",
          shopId: null,
        });

        const shops = [];

        for (const config of shopConfigs) {
          shops.push(await seedShop(tx, config, ownerPassword));
        }

        return shops;
      },
      { timeout: 120_000, maxWait: 15_000 },
    );

    console.log("Seed completed successfully:");
    console.log(`- SUPER_ADMIN: ${superAdminEmail}`);
    console.log("- Demo shop owners:");
    for (const config of shopConfigs) {
      console.log(`  - ${config.owner.email} (${config.name})`);
    }
    console.log(
      `- Shops seeded: ${summary.length} (${summary
        .map((shop) => `${shop.variants} variants / ${shop.orders} orders`)
        .join(", ")})`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error("Seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
