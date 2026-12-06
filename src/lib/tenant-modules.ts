export const TENANT_MODULES = [
  "ecommerce",
  "booking",
  "articles",
  "gallery",
  "reviews",
  "contact",
  "reels",
  "tourism",
  "corporate",
  "gold_prices",
  "payment",
  "otp",
  "coupons",
  "analytics",
  "staff",
  "shipping",
  "ai",
] as const;

export type TenantModule = (typeof TENANT_MODULES)[number];

export function parseTenantModules(value: unknown): TenantModule[] {
  try {
    if (value === null || value === undefined || value === "" || value === "null") {
      return [];
    }

    const parsed: unknown =
      typeof value === "string" ? JSON.parse(value) : value;

    if (
      !Array.isArray(parsed) ||
      !parsed.every(
        (module): module is TenantModule =>
          typeof module === "string" &&
          TENANT_MODULES.includes(module as TenantModule),
      )
    ) {
      return [];
    }

    return parsed;
  } catch {
    return [];
  }
}

export function hasTenantModule(
  modules: readonly TenantModule[],
  module: TenantModule,
): boolean {
  return modules.includes(module);
}

export function canUseTenantModule(
  role: "tenant_admin" | "super_admin",
  modules: readonly TenantModule[],
  module: TenantModule,
): boolean {
  if (role === "super_admin") return true;
  if (module === "booking" && modules.includes("tourism")) return true;
  return hasTenantModule(modules, module);
}

export function enabledMasterTabs(
  modules: readonly TenantModule[],
): Array<"basic" | "branding" | "modules" | "ai" | "identity"> {
  return [
    "basic",
    "branding",
    "modules",
    ...(hasTenantModule(modules, "ai") ? (["ai"] as const) : []),
    "identity",
  ];
}

export const TENANT_MODULE_LABELS: Record<TenantModule, string> = {
  ecommerce: "فروشگاه و سبد خرید",
  booking: "رزرو و نوبت‌دهی آنلاین",
  articles: "بخش مقالات و بلاگ",
  gallery: "گالری و سفارش اختصاصی",
  reviews: "نظرات و دیدگاه‌ها",
  contact: "فرم تماس و ارتباط با ما",
  reels: "ماژول ریلز و ویدیو",
  tourism: "گردشگری",
  corporate: "شرکتی",
  gold_prices: "قیمت لحظه‌ای طلا",
  payment: "درگاه پرداخت",
  otp: "پیامک و احراز هویت OTP",
  coupons: "کدهای تخفیف",
  analytics: "آنالیتیکس فروشگاه",
  staff: "مدیریت کارمندان",
  shipping: "تنظیمات حمل و نقل",
  ai: "هوش مصنوعی",
};
