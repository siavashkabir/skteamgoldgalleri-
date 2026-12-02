import { BUSINESS_DEFAULT_CONFIGS } from "@/config/business-types";
import { TENANT_MODULES, type TenantModule } from "@/lib/tenant-modules";

export type BusinessHeroStyle =
  | "tech"
  | "wellness"
  | "learn"
  | "retail"
  | "jewel"
  | "auto"
  | "building"
  | "food"
  | "beauty"
  | "craft";

export type BusinessDefaultConfig = {
  id: string;
  group: string;
  label: string;
  template_id: "luxury" | "minimal" | "classic" | "medical" | "tourism" | "corporate";
  hero_style: BusinessHeroStyle;
  recommended_modules: TenantModule[];
  allowed_modules: TenantModule[];
  theme: {
    primary: string;
    background: string;
    text: string;
    accent: string;
    card: string;
  };
  content: {
    hero_title: string;
    hero_subtitle: string;
    description: string;
    cta_label: string;
  };
};

export type BusinessCategoryOption = {
  id: string;
  group: string;
  label: string;
  recommendedModules: TenantModule[];
  allowedModules: TenantModule[];
};

export const BUSINESS_GROUP_LABELS: Record<string, string> = {
  technical: "خدمات فنی و صنعتی",
  health: "سلامت و مشاوره",
  education: "آموزش",
  retail: "فروشگاهی",
  automotive: "خودرو",
  building: "ساختمان و املاک",
  local: "خدمات محلی و شخصی",
  art: "هنری و دستی",
};

const configsById = new Map(BUSINESS_DEFAULT_CONFIGS.map((c) => [c.id, c]));
const configsByLabel = new Map(BUSINESS_DEFAULT_CONFIGS.map((c) => [c.label, c]));

// Tenants may hold a category id or (legacy) its Persian label.
export function getBusinessConfig(
  businessType: string | null | undefined,
): BusinessDefaultConfig | null {
  const value = businessType?.trim();
  if (!value) return null;
  return configsById.get(value) ?? configsByLabel.get(value) ?? null;
}

export function getBusinessCategoryOptions(): BusinessCategoryOption[] {
  return BUSINESS_DEFAULT_CONFIGS.map((config) => ({
    id: config.id,
    group: config.group,
    label: config.label,
    recommendedModules: config.recommended_modules,
    allowedModules: config.allowed_modules,
  }));
}

/**
 * Modules a business type may use. Known categories are restricted to their own
 * modules; a missing type keeps legacy behavior (everything); a free-text type
 * gets everything except the gold-only module.
 */
export function getAllowedModules(
  businessType: string | null | undefined,
): TenantModule[] {
  const config = getBusinessConfig(businessType);
  const coreModules: TenantModule[] = [
    "ecommerce",
    "booking",
    "articles",
    "gallery",
    "reviews",
    "contact",
    "reels",
    "payment",
    "otp",
    "coupons",
    "analytics",
    "staff",
    "shipping",
    "ai",
    "ai",
  ];
  if (config) {
    return [...new Set([...config.allowed_modules, ...coreModules])] as TenantModule[];
  }
  if (!businessType?.trim()) return [...TENANT_MODULES];
  return [...TENANT_MODULES.filter((module) => module !== "gold_prices")];
}

export function filterModulesForBusiness(
  businessType: string | null | undefined,
  modules: readonly TenantModule[],
): TenantModule[] {
  const allowed = getAllowedModules(businessType);
  return modules.filter((module) => allowed.includes(module));
}
