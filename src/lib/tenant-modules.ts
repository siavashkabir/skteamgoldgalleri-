export const TENANT_MODULES = [
  "ecommerce",
  "booking",
  "gallery",
  "tourism",
  "corporate",
  "gold_prices",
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

export const TENANT_MODULE_LABELS: Record<TenantModule, string> = {
  ecommerce: "فروشگاه و سبد خرید",
  booking: "رزرو و نوبت‌دهی آنلاین",
  gallery: "گالری و سفارش اختصاصی",
  tourism: "گردشگری",
  corporate: "شرکتی",
  gold_prices: "قیمت لحظه‌ای طلا",
};
