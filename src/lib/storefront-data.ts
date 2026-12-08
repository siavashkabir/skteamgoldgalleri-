import "server-only";

import { headers } from "next/headers";
import { getDbClient } from "@/lib/db";
import {
  DEFAULT_STORE_SLUG,
  DEFAULT_TENANT_ID,
  type StorefrontCategory,
  type StorefrontProduct,
  type StorefrontStore,
} from "@/lib/storefront-types";
import { filterModulesForBusiness } from "@/lib/business-categories";
import { isValidTenantDomain, normalizeTenantDomain, normalizeTenantHost } from "@/lib/tenant-domain";
import { DEFAULT_THEME_SETTINGS, parseThemeSettings, type ThemeSettings } from "@/lib/theme-settings";
import { getOptionalAuthenticatedProfile } from "@/lib/admin-context";
import { parseTenantModules } from "@/lib/tenant-modules";
import { resolveTenantDomain } from "@/lib/tenant-domain-resolver";

type StorefrontDatabase = Awaited<ReturnType<typeof getDbClient>>;

const fallbackDefaultStore: StorefrontStore = {
  id: DEFAULT_TENANT_ID,
  slug: DEFAULT_STORE_SLUG,
  name: "گالری طلای امیر",
  domain: null,
  description: "",
  showcaseDescription: null,
  instagramUrl: null,
  telegramUrl: null,
  whatsappUrl: null,
  logoUrl: null,
  heroTitle: null,
  heroSubtitle: null,
  phoneNumbers: [],
  addressText: null,
  locationUrl: null,
  socialLinks: {},
  tomanRate: null,
  themeSettings: DEFAULT_THEME_SETTINGS,
  status: "active",
  expiryDate: null,
  templateId: "luxury",
  businessType: null,
  enabledModules: ["ecommerce", "gallery", "gold_prices"],
};

let warnedAboutBuildFallback = false;

async function getStorefrontDatabase(): Promise<StorefrontDatabase | null> {
  try {
    return await getDbClient();
  } catch (error) {
    if (!warnedAboutBuildFallback) {
      const isMissingDatabaseEnv =
        error instanceof Error &&
        error.message.includes("Missing required environment variable");
      console.warn(
        isMissingDatabaseEnv
          ? "Database environment variables are missing; using fallback storefront data."
          : "Database is unavailable; using fallback storefront data.",
        error,
      );
      warnedAboutBuildFallback = true;
    }
    return null;
  }
}

export async function getStoreBySlug(
  slug: string,
): Promise<StorefrontStore | null> {
  try {
    const db = await getStorefrontDatabase();
    if (!db) {
      const fallback =
        slug.toLowerCase() === DEFAULT_TENANT_ID ||
        slug.toLowerCase() === DEFAULT_STORE_SLUG
          ? fallbackDefaultStore
          : null;
      return await applyPreviewIfAny(fallback);
    }

    const shopsTable = await db.execute(
      `SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'shops'`,
    );

    const normalizedSlug = slug.trim().toLowerCase();
    const lookupSlug =
      normalizedSlug === DEFAULT_STORE_SLUG
        ? DEFAULT_TENANT_ID
        : normalizedSlug;
    const result = shopsTable.rows.length
      ? await db.execute({
        sql: `SELECT t.id, t.name, t.domain, t.description,
               t.showcase_description, t.instagram_url,
               t.telegram_url, t.whatsapp_url, t.logo_url, t.hero_title,
               t.hero_subtitle, t.phone_numbers, t.address_text,
               t.location_url, t.social_links, t.toman_rate,
               t.theme_settings, t.status, t.expiry_date, t.template_id,
               t.business_type, t.enabled_modules, t.show_header_widget,
               t.show_chart, t.chart_type, t.chart_color, t.enabled_currencies
        FROM tenants t
        WHERE lower(t.id) = ? LIMIT 1`,
        args: [lookupSlug],
      })
    : await db.execute({
        sql: `SELECT id, name, domain, description, showcase_description,
               instagram_url, telegram_url, whatsapp_url, logo_url, hero_title,
               hero_subtitle, phone_numbers, address_text, location_url,
               social_links, toman_rate, theme_settings, status, expiry_date,
               template_id, business_type, enabled_modules, show_header_widget,
               show_chart, chart_type, chart_color, enabled_currencies
        FROM tenants
        WHERE lower(id) = ? LIMIT 1`,
        args: [lookupSlug],
      });
  
  const row = result.rows[0];
  if (!row) {
    return null;
  }

  const rawName = row.name == null ? "فروشگاه" : String(row.name);
  const tenantId = String(row.id);
  const businessType =
    row.business_type === null ? null : String(row.business_type);
  const store: StorefrontStore = {
    id: tenantId,
    slug: tenantId.toLowerCase() === DEFAULT_TENANT_ID
      ? DEFAULT_STORE_SLUG
      : tenantId,
    name: tenantId === DEFAULT_TENANT_ID ? "گالری طلای امیر" : rawName,
    domain: row.domain === null ? null : String(row.domain),
    description: row.description === null ? "" : String(row.description),
    showcaseDescription:
      row.showcase_description === null
        ? null
        : String(row.showcase_description),
    instagramUrl:
      row.instagram_url === null ? null : String(row.instagram_url),
    telegramUrl: row.telegram_url === null ? null : String(row.telegram_url),
    whatsappUrl: row.whatsapp_url === null ? null : String(row.whatsapp_url),
    logoUrl: row.logo_url === null ? null : String(row.logo_url),
    heroTitle: row.hero_title === null ? null : String(row.hero_title),
    heroSubtitle: row.hero_subtitle === null ? null : String(row.hero_subtitle),
    phoneNumbers: parseStringArray(row.phone_numbers),
    addressText: row.address_text === null ? null : String(row.address_text),
    locationUrl: row.location_url === null ? null : String(row.location_url),
    socialLinks: parseStringRecord(row.social_links),
    tomanRate: parseNullableNumber(row.toman_rate),
    themeSettings: parseThemeSettings(row.theme_settings),
    status: readTenantStatus(row.status),
    expiryDate: row.expiry_date === null ? null : String(row.expiry_date),
    templateId: readTemplateId(row.template_id),
    businessType,
    enabledModules: filterModulesForBusiness(
      businessType,
      parseTenantModules(row.enabled_modules),
    ),
    show_header_widget:
      row.show_header_widget == null ? true : Number(row.show_header_widget) === 1,
    show_chart:
      row.show_chart == null ? true : Number(row.show_chart) === 1,
    chart_type: row.chart_type === "bar" ? "bar" : "line",
    chart_color:
      row.chart_color == null ? null : String(row.chart_color),
    enabled_currencies:
      row.enabled_currencies == null
        ? JSON.stringify(
            businessType === "auto_parts"
              ? ["USD", "EUR", "AED", "TRY", "CNY"]
              : ["USD", "EUR", "AED", "TRY", "CNY"],
          )
        : String(row.enabled_currencies),
  };
  return await applyPreviewIfAny(store);
  } catch (error) {
    console.error(`Could not load storefront "${slug}":`, error);
    const fallback =
      slug.toLowerCase() === DEFAULT_TENANT_ID ||
      slug.toLowerCase() === DEFAULT_STORE_SLUG
        ? fallbackDefaultStore
        : null;
    return await applyPreviewIfAny(fallback);
  }
}

export async function getStoreSlugByDomain(host: string): Promise<string | null> {
  try {
    if (/[/?#]/.test(host)) return null;
    const normalizedHost = normalizeTenantDomain(host)
      .replace(/^https?:\/\//i, "")
      .replace(/:\d+$/, "")
      .replace(/\.$/, "");
    return isValidTenantDomain(normalizedHost)
      ? await resolveTenantDomain(normalizedHost)
      : null;
  } catch (error) {
    console.error("Could not resolve custom storefront domain:", error);
    return null;
  }
}

export async function getStorefrontBanner(): Promise<string> {
  try {
    const db = await getStorefrontDatabase();
    if (!db) {
      return "";
    }
    const result = await db.execute(
      "SELECT banner_text FROM master_settings WHERE id = 'global' LIMIT 1",
    );
    return result.rows[0]?.banner_text == null
      ? ""
      : String(result.rows[0].banner_text);
  } catch (error) {
    console.error("Could not load storefront banner:", error);
    return "";
  }
}

export async function getStorefrontCatalog(tenantId: string): Promise<{
  categories: StorefrontCategory[];
  products: StorefrontProduct[];
}> {
  try {
    const db = await getStorefrontDatabase();
    if (!db) {
      return { categories: [], products: [] };
    }

  const [categoryResult, productColumnsResult] = await Promise.all([
    db.execute({
      sql: "SELECT id, name, parent_id FROM categories WHERE tenant_id = ? ORDER BY name",
      args: [tenantId],
    }),
    db.execute("PRAGMA table_info(products)"),
  ]);
  const columns = new Set(
    productColumnsResult.rows.map((row) => String(row.name)),
  );
  const nameColumn = columns.has("name") ? "name" : "title";
  const descriptionColumn = columns.has("description")
    ? "p.description"
    : "NULL";
  const imageColumn = columns.has("image_url") ? "p.image_url" : "NULL";
  const categoryIdColumn = columns.has("category_id") ? "p.category_id" : "NULL";
  const categoryJoin = columns.has("category_id")
    ? "LEFT JOIN categories c ON c.id = p.category_id AND c.tenant_id = p.tenant_id"
    : "";
  const categoryNameExpression = columns.has("category_id")
    ? columns.has("category")
      ? "COALESCE(c.name, p.category)"
      : "c.name"
    : columns.has("category")
      ? "p.category"
      : "NULL";
  const productResult = await db.execute({
    sql: `SELECT p.id, p.${nameColumn} AS product_name, p.price, p.weight,
                 ${columns.has("labor_percentage") ? "p.labor_percentage" : "NULL"} AS labor_percentage,
                 ${descriptionColumn} AS description,
                 ${imageColumn} AS image_url,
                 ${categoryIdColumn} AS category_id,
                 ${categoryNameExpression} AS category_name,
                 ${columns.has("specifications") ? "p.specifications" : "'{}'"} AS specifications,
                 ${columns.has("custom_fields") ? "p.custom_fields" : "'{}'"} AS custom_fields,
                 ${columns.has("images") ? "p.images" : "'[]'"} AS images,
                 r.rating_average, COALESCE(r.rating_count, 0) AS rating_count
          FROM products p
          ${categoryJoin}
          LEFT JOIN (
            SELECT product_id, AVG(rating) AS rating_average, COUNT(*) AS rating_count
            FROM reviews
            WHERE tenant_id = ?
            GROUP BY product_id
          ) r ON r.product_id = p.id
          WHERE p.tenant_id = ? AND p.is_visible = 1
          ORDER BY p.id DESC`,
    args: [tenantId, tenantId],
  });

    return {
    categories: categoryResult.rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      parentId: row.parent_id === null ? null : String(row.parent_id),
      slug: categorySlug(String(row.name)),
    })),
    products: productResult.rows.map((row) => ({
      id: String(row.id),
      name: String(row.product_name ?? ""),
      price: parseNullableNumber(row.price),
      weight: parseNullableNumber(row.weight),
      laborPercentage: parseNullableNumber(row.labor_percentage),
      description: row.description === null ? "" : String(row.description),
      imageUrl: row.image_url === null ? null : String(row.image_url),
      categoryId: row.category_id === null ? null : String(row.category_id),
      categoryName:
        row.category_name === null ? null : String(row.category_name),
      specifications: parseStringRecord(row.specifications),
      customFields: parseStringRecord(row.custom_fields),
      images: parseStringArray(row.images),
      ratingAverage: parseNullableNumber(row.rating_average),
      ratingCount: parseNonNegativeNumber(row.rating_count),
    })),
    };
  } catch (error) {
    console.error("Could not load storefront catalog:", error);
    return { categories: [], products: [] };
  }
}

export async function getStorefrontCategories(
  tenantId: string,
): Promise<StorefrontCategory[]> {
  try {
    const db = await getStorefrontDatabase();
    if (!db) return [];

    const result = await db.execute({
      sql: "SELECT id, name, parent_id FROM categories WHERE tenant_id = ? ORDER BY name",
      args: [tenantId],
    });
    return result.rows.map((row) => ({
      id: String(row.id),
      name: String(row.name),
      parentId: row.parent_id === null ? null : String(row.parent_id),
      slug: categorySlug(String(row.name)),
    }));
  } catch (error) {
    console.error("Could not load storefront categories:", error);
    return [];
  }
}

export async function getVisibleProduct(
  tenantId: string,
  productId: string,
): Promise<StorefrontProduct | null> {
  try {
    const db = await getStorefrontDatabase();
    if (!db) return null;

  const productColumnsResult = await db.execute("PRAGMA table_info(products)");
  const columns = new Set(
    productColumnsResult.rows.map((row) => String(row.name)),
  );
  const nameColumn = columns.has("name") ? "name" : "title";
  const descriptionColumn = columns.has("description")
    ? "description"
    : "NULL";
  const imageColumn = columns.has("image_url") ? "image_url" : "NULL";
  const categoryIdColumn = columns.has("category_id") ? "category_id" : "NULL";
  const categoryJoin = columns.has("category_id")
    ? "LEFT JOIN categories c ON c.id = p.category_id AND c.tenant_id = p.tenant_id"
    : "";
  const categoryNameExpression = columns.has("category_id")
    ? columns.has("category")
      ? "COALESCE(c.name, p.category)"
      : "c.name"
    : columns.has("category")
      ? "p.category"
      : "NULL";
  const result = await db.execute({
    sql: `SELECT p.id, p.${nameColumn} AS product_name, p.price, p.weight,
                 ${columns.has("labor_percentage") ? "p.labor_percentage" : "NULL"} AS labor_percentage,
                 ${descriptionColumn} AS description,
                 ${imageColumn} AS image_url,
                 ${categoryIdColumn} AS category_id,
                 ${categoryNameExpression} AS category_name,
                 ${columns.has("specifications") ? "p.specifications" : "'{}'"} AS specifications,
                 ${columns.has("custom_fields") ? "p.custom_fields" : "'{}'"} AS custom_fields,
                 ${columns.has("images") ? "p.images" : "'[]'"} AS images,
                 r.rating_average, COALESCE(r.rating_count, 0) AS rating_count
          FROM products p
          ${categoryJoin}
          LEFT JOIN (
            SELECT product_id, AVG(rating) AS rating_average, COUNT(*) AS rating_count
            FROM reviews
            WHERE tenant_id = ?
            GROUP BY product_id
          ) r ON r.product_id = p.id
          WHERE p.tenant_id = ? AND p.id = ? AND p.is_visible = 1
          LIMIT 1`,
    args: [tenantId, tenantId, productId],
  });
  const row = result.rows[0];
    return row
    ? {
        id: String(row.id),
        name: String(row.product_name ?? ""),
        price: parseNullableNumber(row.price),
        weight: parseNullableNumber(row.weight),
        laborPercentage: parseNullableNumber(row.labor_percentage),
        description: row.description === null ? "" : String(row.description),
        imageUrl: row.image_url === null ? null : String(row.image_url),
        categoryId: row.category_id === null ? null : String(row.category_id),
        categoryName:
          row.category_name === null ? null : String(row.category_name),
        specifications: parseStringRecord(row.specifications),
        customFields: parseStringRecord(row.custom_fields),
        images: parseStringArray(row.images),
        ratingAverage: parseNullableNumber(row.rating_average),
        ratingCount: parseNonNegativeNumber(row.rating_count),
      }
    : null;
  } catch (error) {
    console.error("Could not load storefront product:", error);
    return null;
  }
}

export async function getStorefrontCustomerState(tenantId: string): Promise<{
  wishlistedProductIds: string[];
} | null> {
  try {
    const db = await getStorefrontDatabase();
    if (!db) return null;

    const profile = await getOptionalAuthenticatedProfile();
    if (
      !profile ||
      profile.role !== "customer" ||
      profile.tenantId !== tenantId
    ) {
      return null;
    }

    const result = await db.execute({
      sql: "SELECT product_id FROM wishlist WHERE tenant_id = ? AND customer_id = ?",
      args: [tenantId, profile.userId],
    });
    return {
      wishlistedProductIds: result.rows.map((row) => String(row.product_id)),
    };
  } catch (error) {
    console.error("Could not load storefront customer state:", error);
    return null;
  }
}

function parseStringArray(value: unknown): string[] {
  if (value == null) return [];
  let parsed: unknown;
  try {
    parsed = typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    return [];
  }
  if (!Array.isArray(parsed) || !parsed.every((item) => typeof item === "string")) {
    return [];
  }
  return parsed;
}

function parseNullableNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseNonNegativeNumber(value: unknown): number {
  const parsed = parseNullableNumber(value);
  return parsed === null ? 0 : Math.max(0, parsed);
}

function readTenantStatus(value: unknown): StorefrontStore["status"] {
  if (value === "trial" || value === "suspended") {
    return value;
  }
  return "active";
}

function readTemplateId(value: unknown): StorefrontStore["templateId"] {
  if (
    value === "minimal" ||
    value === "classic" ||
    value === "medical" ||
    value === "tourism" ||
    value === "corporate"
  ) {
    return value;
  }
  return "luxury";
}

function parseStringRecord(value: unknown): Record<string, string> {
  if (value == null) return {};
  let parsed: unknown;
  try {
    parsed = typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    return {};
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    !Object.values(parsed).every((item) => typeof item === "string")
  ) {
    return {};
  }
  return parsed as Record<string, string>;
}

export type PreviewOverrides = {
  name?: string;
  description?: string;
  heroTitle?: string | null;
  heroSubtitle?: string | null;
  businessType?: string | null;
  templateId?: string;
  theme?: ThemeSettings | null;
};

export async function getCurrentPreviewToken(): Promise<string | null> {
  try {
    const h = await headers();
    const fromHeader = h.get("x-preview-token");
    if (fromHeader && fromHeader.trim()) return fromHeader.trim().slice(0, 100);
  } catch {
    // headers() unavailable outside request scope
  }
  return null;
}

export async function getPreviewRecord(
  token: string,
): Promise<{ tenantId: string; expiresAt: number; overrides: PreviewOverrides } | null> {
  if (!token || token.length > 100) return null;
  try {
    const db = await getStorefrontDatabase();
    if (!db) return null;
    const result = await db.execute({
      sql: "SELECT value FROM platform_settings WHERE key = ? LIMIT 1",
      args: [`preview_${token}`],
    });
    const raw = result.rows[0]?.value;
    if (typeof raw !== "string") return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const data = parsed as Record<string, unknown>;
    const expiresAt = Number(data.expiresAt);
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      await db
        .execute({
          sql: "DELETE FROM platform_settings WHERE key = ?",
          args: [`preview_${token}`],
        })
        .catch(() => undefined);
      return null;
    }
    const tenantId = typeof data.tenantId === "string" ? data.tenantId : "";
    if (!tenantId) return null;
    const overrides =
      data.overrides && typeof data.overrides === "object" && !Array.isArray(data.overrides)
        ? (data.overrides as PreviewOverrides)
        : {};
    return { tenantId, expiresAt, overrides };
  } catch {
    return null;
  }
}

function applyPreviewOverrides(
  store: StorefrontStore,
  overrides: PreviewOverrides,
): StorefrontStore {
  const next = { ...store };
  if (typeof overrides.name === "string" && overrides.name.trim()) {
    next.name = overrides.name.trim();
  }
  if (overrides.description !== undefined) {
    next.description =
      typeof overrides.description === "string" ? overrides.description : store.description;
  }
  if (overrides.heroTitle !== undefined) {
    next.heroTitle =
      overrides.heroTitle === null ? null : String(overrides.heroTitle ?? store.heroTitle);
  }
  if (overrides.heroSubtitle !== undefined) {
    next.heroSubtitle =
      overrides.heroSubtitle === null ? null : String(overrides.heroSubtitle ?? store.heroSubtitle);
  }
  if (typeof overrides.businessType === "string" || overrides.businessType === null) {
    next.businessType = overrides.businessType as string | null;
  }
  if (typeof overrides.templateId === "string") {
    next.templateId = overrides.templateId as StorefrontStore["templateId"];
  }
  if (overrides.theme && typeof overrides.theme === "object") {
    next.themeSettings = overrides.theme;
  }
  return next;
}

async function applyPreviewIfAny(
  store: StorefrontStore | null,
): Promise<StorefrontStore | null> {
  if (!store) return null;
  const token = await getCurrentPreviewToken();
  if (!token) return store;
  const record = await getPreviewRecord(token);
  if (!record || record.tenantId !== store.id || record.expiresAt <= Date.now()) {
    return store;
  }
  return applyPreviewOverrides(store, record.overrides);
}

export function categorySlug(name: string): string {
  return name.trim().toLocaleLowerCase("fa").replace(/\s+/g, "-");
}
