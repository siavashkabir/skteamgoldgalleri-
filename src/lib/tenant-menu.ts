import { TENANT_MODULES, type TenantModule } from "./tenant-modules";

/**
 * آیتم‌های منوی فروشگاه.
 * چیدمان، پنهان‌سازی و برچسب‌ها از پنل مرکزی (مستر ادمین) تنظیم می‌شود
 * و در ستون tenants.menu_settings ذخیره می‌شود.
 */
export const MENU_ITEM_IDS = [
  "products",
  "articles",
  "reels",
  "wishlist",
  "custom-order",
  "contact",
  "cart",
] as const;

export type MenuItemId = (typeof MENU_ITEM_IDS)[number];

export const MENU_ITEM_LABELS: Record<MenuItemId, string> = {
  products: "محصولات",
  articles: "مقالات",
  reels: "ریلز",
  wishlist: "علاقه‌مندی‌ها",
  "custom-order": "سفارش اختصاصی",
  contact: "تماس با ما",
  cart: "سبد خرید",
};

/** ماژولی که وجود آیتم منو به آن وابسته است. */
export const MENU_ITEM_MODULE: Record<MenuItemId, TenantModule | null> = {
  products: null,
  articles: "articles",
  reels: "reels",
  wishlist: null,
  "custom-order": "gallery",
  contact: "contact",
  cart: null,
};

export type MenuSettings = {
  order: MenuItemId[];
  hidden: MenuItemId[];
  labels: Record<string, string>;
};

export const DEFAULT_MENU_SETTINGS: MenuSettings = {
  order: [...MENU_ITEM_IDS],
  hidden: [],
  labels: {},
};

export function isMenuItemId(value: unknown): value is MenuItemId {
  return MENU_ITEM_IDS.includes(value as MenuItemId);
}

function cleanLabels(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object") return {};
  const labels: Record<string, string> = {};
  for (const [key, label] of Object.entries(value as Record<string, unknown>)) {
    if (!isMenuItemId(key) || typeof label !== "string") continue;
    const trimmed = label.trim().slice(0, 24);
    if (trimmed) labels[key] = trimmed;
  }
  return labels;
}

export function parseMenuSettings(value: unknown): MenuSettings {
  if (value === null || value === undefined || value === "" || value === "null") {
    return DEFAULT_MENU_SETTINGS;
  }
  try {
    const parsed: unknown = typeof value === "string" ? JSON.parse(value) : value;
    if (!parsed || typeof parsed !== "object") return DEFAULT_MENU_SETTINGS;
    const data = parsed as Record<string, unknown>;
    const order = Array.isArray(data.order)
      ? data.order.filter(isMenuItemId)
      : [...MENU_ITEM_IDS];
    const hidden = Array.isArray(data.hidden) ? data.hidden.filter(isMenuItemId) : [];
    const unique = [...new Set(order)];
    // آیتم‌های تازه‌اضافه‌شده به انتهای منو اضافه می‌شوند تا چیزی گم نشود.
    for (const id of MENU_ITEM_IDS) {
      if (!unique.includes(id)) unique.push(id);
    }
    return { order: unique, hidden: [...new Set(hidden)], labels: cleanLabels(data.labels) };
  } catch {
    return DEFAULT_MENU_SETTINGS;
  }
}

export type ResolvedMenuItem = { id: MenuItemId; label: string };

/**
 * منوی نهایی: به ترتیب تنظیم‌شده، فقط آیتم‌های ممکن برای این فروشگاه،
 * و بدون آیتم‌های پنهان‌شده.
 */
export function resolveMenu(
  modules: readonly TenantModule[],
  settings: MenuSettings,
  options: { isCorporate?: boolean; hasEcommerce?: boolean } = {},
): ResolvedMenuItem[] {
  const isCorporate = options.isCorporate ?? modules.includes("corporate");
  const hasEcommerce = options.hasEcommerce ?? (modules.includes("ecommerce") && !isCorporate);

  return settings.order
    .filter((id) => !settings.hidden.includes(id))
    .filter((id) => {
      const module = MENU_ITEM_MODULE[id];
      if (module) return modules.includes(module);
      // محصولات، علاقه‌مندی‌ها و سبد خرید فقط در فروشگاه فروشگاهی معنی دارند.
      return hasEcommerce;
    })
    .map((id) => ({ id, label: settings.labels[id] ?? MENU_ITEM_LABELS[id] }));
}

export function isValidMenuItemId(value: unknown): value is MenuItemId {
  return MENU_ITEM_IDS.includes(value as MenuItemId);
}

export function isValidModuleId(value: unknown): value is TenantModule {
  return TENANT_MODULES.includes(value as TenantModule);
}
