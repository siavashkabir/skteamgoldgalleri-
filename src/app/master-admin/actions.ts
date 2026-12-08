"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSuperAdminContext } from "@/lib/admin-context";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { setImpersonatedTenant, clearImpersonatedTenant } from "@/lib/admin-impersonation";
import {
  DEFAULT_STOREFRONT_LAYOUT,
  DEFAULT_THEME_SETTINGS,
  isThemeColor,
  parseThemeSettings,
  type ThemeSettings,
} from "@/lib/theme-settings";
import {
  parseStorefrontCopy,
  STOREFRONT_COPY_FIELDS,
} from "@/lib/storefront-copy";
import { filterModulesForBusiness } from "@/lib/business-categories";
import {
  TENANT_MODULES,
  type TenantModule,
} from "@/lib/tenant-modules";
import {
  APINEX_AUTO_MODEL,
  DEFAULT_TENANT_AI_CONFIG,
  parseTenantAiConfig,
  TENANT_AI_CAPABILITIES,
  TENANT_AI_PROVIDER_IDS,
  type TenantAiConfig,
  type TenantAiProvider,
  type TenantAiProviderId,
} from "@/lib/tenant-ai";
import {
  PROVIDER_DEFAULTS,
  getPlatformAiProvider,
  getPlatformProviderForPing,
  detectProviderTemperatureLimit,
  getProviderForPing,
  listPlatformModelCatalog,
  listProviderModelCatalog,
  pingProvider,
  recordProviderPing,
  saveEncryptedPlatformValue,
  savePlatformAiProvider,
  saveTenantProvider,
} from "@/lib/ai-gateway";
import { isValidTenantDomain, normalizeTenantDomain } from "@/lib/tenant-domain";
import {
  MASTER_AI_CAPABILITIES,
  MASTER_AI_SETTINGS_KEY,
  parseMasterAiSettings,
} from "@/lib/master-ai-settings";

export type TenantActionState = {
  error?: string;
  success?: string;
};

export async function createTenant(
  _previousState: TenantActionState,
  formData: FormData,
): Promise<TenantActionState> {
  await getSuperAdminContext();

  const nameEntry = formData.get("name");
  const domainEntry = formData.get("domain");
  const ownerEmail = readText(formData, "owner_email").toLowerCase();
  const templateId = readTemplateId(formData);
  const businessType = readText(formData, "business_type");
  const enabledModules = filterForBusiness(
    businessType,
    readTenantModules(formData),
  );
  const status = readTenantStatus(formData);
  const expiryDate = readExpiryDate(formData);
  const tomanRate = readOptionalPositiveNumber(formData, "toman_rate");
  const aiProviders = formData.has("ai_config_present")
    ? readTenantAiProviders(formData)
    : [];
  const aiConfig = formData.has("ai_config_present")
    ? readTenantAiConfig(formData)
    : DEFAULT_TENANT_AI_CONFIG;
  const displaySettings = readDisplaySettings(formData);
  const phoneNumbers = readText(formData, "phone_numbers")
    .split(/\r?\n/)
    .map((phone) => phone.trim())
    .filter(Boolean);
  const addressText = readText(formData, "address_text");
  const locationUrl = readText(formData, "location_url");
  const instagramUrl = readText(formData, "instagram_url");
  const telegramUrl = readText(formData, "telegram_url");
  const whatsappUrl = readText(formData, "whatsapp_url");
  const name = typeof nameEntry === "string" ? nameEntry.trim() : "";
  const domain = normalizeDomainInput(
    typeof domainEntry === "string" ? domainEntry : "",
  );
  const id = crypto.randomUUID();

  if (!name) {
    return { error: "نام فروشگاه را وارد کنید." };
  }
  if (name.length > 120) {
    return { error: "نام فروشگاه نباید بیشتر از ۱۲۰ نویسه باشد." };
  }
  if (domain && !isValidTenantDomain(domain)) {
    return { error: "نام دامنه معتبر نیست؛ فقط نام میزبان را وارد کنید." };
  }
  if (
    domain &&
    (await db.execute({
      sql: "SELECT id FROM tenants WHERE lower(trim(replace(replace(domain, 'https://', ''), 'http://', ''))) = ? LIMIT 1",
      args: [domain],
    })).rows.length
  ) {
    return { error: "این دامنه قبلاً به فروشگاه دیگری متصل شده است." };
  }
  if (!isEmail(ownerEmail)) {
    return { error: "ایمیل مالک فروشگاه معتبر نیست." };
  }
  const existingOwner = await db.execute({
    sql: "SELECT 1 FROM tenants WHERE lower(trim(owner_email)) = ? LIMIT 1",
    args: [ownerEmail],
  });
  if (existingOwner.rows.length) {
    return { error: "این ایمیل قبلاً مالک یک فروشگاه ثبت شده است." };
  }
  if (await isCustomerEmail(ownerEmail)) {
    return { error: "این ایمیل به حساب مشتری تعلق دارد؛ برای مالک فروشگاه از یک حساب مدیریتی استفاده کنید." };
  }
  if (!templateId || !status || expiryDate === false || tomanRate === false || !aiProviders || !aiConfig || !displaySettings) {
    return { error: "قالب یا وضعیت اشتراک معتبر نیست." };
  }
  if (!enabledModules || businessType.length > 120) {
    return { error: "نوع کسب‌وکار یا ماژول‌های انتخاب‌شده معتبر نیستند." };
  }
  for (const [label, value] of [
    ["موقعیت مکانی", locationUrl],
    ["اینستاگرام", instagramUrl],
    ["تلگرام", telegramUrl],
    ["واتساپ", whatsappUrl],
  ]) {
    if (value && !isHttpUrl(value)) {
      return { error: `نشانی ${label} باید با http یا https شروع شود.` };
    }
  }
  if (
    addressText.length > 1000 ||
    phoneNumbers.length > 10 ||
    phoneNumbers.some((phone) => phone.length > 40)
  ) {
    return { error: "اطلاعات تماس معتبر نیستند." };
  }
  const logoResult = await uploadTenantLogo(formData, id);
  if (logoResult.error) return { error: logoResult.error };
  const kycData = readInitialKyc(formData);
  if (!kycData) {
    return { error: "اطلاعات اولیه احراز هویت معتبر نیست." };
  }
  const themeResult = await readThemeSettings(formData, id);
  if (!themeResult.theme) {
    return { error: themeResult.error ?? "تنظیمات پوسته فروشگاه معتبر نیستند." };
  }

  await db.execute({
    sql: `INSERT INTO tenants
            (id, name, domain, owner_email, business_type, template_id,
             enabled_modules, kyc_data, logo_url, status, expiry_date, theme_settings,
             toman_rate, phone_numbers, address_text, location_url, instagram_url,
             telegram_url, whatsapp_url, social_links, show_header_widget,
             show_chart, chart_type, chart_color, enabled_currencies,
             ai_persona_mode, ai_allowed_topics, ai_custom_prompt, ai_config)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [
      id,
      name,
      domain || null,
      ownerEmail,
      businessType || null,
      templateId,
      JSON.stringify(enabledModules),
      JSON.stringify(kycData),
      logoResult.url,
      status,
      expiryDate || null,
      JSON.stringify(themeResult.theme),
      tomanRate,
      JSON.stringify(phoneNumbers),
      addressText || null,
      locationUrl || null,
      instagramUrl || null,
      telegramUrl || null,
      whatsappUrl || null,
      JSON.stringify({
        instagram: instagramUrl,
        telegram: telegramUrl,
        whatsapp: whatsappUrl,
      }),
      displaySettings.showHeaderWidget,
      displaySettings.showChart,
      displaySettings.chartType,
      displaySettings.chartColor,
      displaySettings.enabledCurrencies,
      aiConfig.mode,
      aiConfig.allowedTopics,
      aiConfig.customPrompt,
      JSON.stringify(aiConfig),
    ],
  });
  if (aiProviders.length) await saveTenantAiProviders(id, aiProviders);
  await saveMarketOverrides(id, formData);

  revalidatePath("/master-admin");
  return { success: "فروشگاه جدید با موفقیت اضافه شد." };
}

export async function updateTenant(
  _previousState: TenantActionState,
  formData: FormData,
): Promise<TenantActionState> {
  await getSuperAdminContext();

  const idEntry = formData.get("id");
  const nameEntry = formData.get("name");
  const domainEntry = formData.get("domain");
  const ownerEmail = readText(formData, "owner_email").toLowerCase();
  const templateId = readTemplateId(formData);
  const businessType = readText(formData, "business_type");
  const enabledModules = filterForBusiness(
    businessType,
    readTenantModules(formData),
  );
  const logoUrl = readText(formData, "logo_url");
  const directLogoUrl = readText(formData, "logo_url_direct");
  const heroTitle = readText(formData, "hero_title");
  const heroSubtitle = readText(formData, "hero_subtitle");
  const phoneNumbers = readText(formData, "phone_numbers")
    .split(/\r?\n/)
    .map((phone) => phone.trim())
    .filter(Boolean);
  const addressText = readText(formData, "address_text");
  const locationUrl = readText(formData, "location_url");
  const instagramUrl = readText(formData, "instagram_url");
  const telegramUrl = readText(formData, "telegram_url");
  const whatsappUrl = readText(formData, "whatsapp_url");
  const tomanRateInput = readText(formData, "toman_rate");
  const tomanRate = tomanRateInput ? Number(tomanRateInput) : null;
  const hasAiFields = formData.has("ai_config_present");
  const aiProviders = hasAiFields ? readTenantAiProviders(formData) : [];
  const aiConfig = hasAiFields ? readTenantAiConfig(formData) : null;
  const displaySettings = readDisplaySettings(formData);
  const status = readTenantStatus(formData);
  const expiryDate = readExpiryDate(formData);
  const description = readText(formData, "description");
  const id = typeof idEntry === "string" ? idEntry.trim() : "";
  const name = typeof nameEntry === "string" ? nameEntry.trim() : "";
  const domain = normalizeDomainInput(
    typeof domainEntry === "string" ? domainEntry : "",
  );

  if (!id) {
    return { error: "شناسه فروشگاه معتبر نیست." };
  }
  if (!name || name.length > 120) {
    return { error: "نام فروشگاه را وارد کنید (حداکثر ۱۲۰ نویسه)." };
  }
  if (!status || expiryDate === false) {
    return { error: "وضعیت یا تاریخ پایان اشتراک معتبر نیست." };
  }
  if (!isEmail(ownerEmail)) {
    return { error: "ایمیل مالک فروشگاه معتبر نیست." };
  }
  const existingOwner = await db.execute({
    sql: `SELECT 1 FROM tenants
          WHERE lower(trim(owner_email)) = ? AND id <> ? LIMIT 1`,
    args: [ownerEmail, id],
  });
  if (existingOwner.rows.length) {
    return { error: "این ایمیل قبلاً مالک یک فروشگاه دیگر است." };
  }
  if (await isCustomerEmail(ownerEmail)) {
    return { error: "این ایمیل به حساب مشتری تعلق دارد؛ برای مالک فروشگاه از یک حساب مدیریتی استفاده کنید." };
  }
  if (
    !templateId ||
    !displaySettings ||
    (hasAiFields && (!aiProviders || !aiConfig))
  ) {
    return { error: "قالب فروشگاه معتبر نیست." };
  }
  if (!enabledModules || businessType.length > 120) {
    return { error: "نوع کسب‌وکار یا ماژول‌های انتخاب‌شده معتبر نیستند." };
  }
  const initialKyc = readInitialKyc(formData);
  if (!initialKyc) {
    return { error: "اطلاعات احراز هویت معتبر نیست." };
  }
  const logoResult = await uploadTenantLogo(formData, id);
  if (logoResult.error) return { error: logoResult.error };
  const finalLogoUrl = directLogoUrl || logoResult.url || logoUrl;
  if (domain && !isValidTenantDomain(domain)) {
    return { error: "نام دامنه معتبر نیست؛ فقط نام میزبان را وارد کنید." };
  }
  if (
    domain &&
    (await db.execute({
      sql: `SELECT id FROM tenants
            WHERE lower(trim(replace(replace(domain, 'https://', ''), 'http://', ''))) = ?
              AND id <> ? LIMIT 1`,
      args: [domain, id],
    })).rows.length
  ) {
    return { error: "این دامنه قبلاً به فروشگاه دیگری متصل شده است." };
  }
  for (const [label, value] of [
    ["لوگو", finalLogoUrl],
    ["موقعیت مکانی", locationUrl],
    ["اینستاگرام", instagramUrl],
    ["تلگرام", telegramUrl],
    ["واتساپ", whatsappUrl],
  ]) {
    if (value && !isHttpUrl(value)) {
      return { error: `نشانی ${label} باید با http یا https شروع شود.` };
    }
  }
  if (
    heroTitle.length > 200 ||
    heroSubtitle.length > 1000 ||
    description.length > 5000 ||
    addressText.length > 1000 ||
    phoneNumbers.length > 10 ||
    phoneNumbers.some((phone) => phone.length > 40) ||
    (tomanRate !== null && (!Number.isFinite(tomanRate) || tomanRate <= 0))
  ) {
    return { error: "مقادیر تنظیمات فروشگاه معتبر نیستند." };
  }

  const themeResult = await readThemeSettings(formData, id);
  if (!themeResult.theme) {
    return { error: themeResult.error ?? "تنظیمات پوسته فروشگاه معتبر نیستند." };
  }

  const result = await db.execute({
    sql: `UPDATE tenants SET name = ?, domain = ?, owner_email = ?, business_type = ?,
          enabled_modules = ?, kyc_data = ?, template_id = ?,
          description = ?, logo_url = ?, hero_title = ?,
          hero_subtitle = ?, phone_numbers = ?, address_text = ?, location_url = ?,
          instagram_url = ?, telegram_url = ?, whatsapp_url = ?, social_links = ?,
          toman_rate = ?, theme_settings = ?, status = ?, expiry_date = ?,
          show_header_widget = ?, show_chart = ?, chart_type = ?,
          chart_color = ?, enabled_currencies = ?,
          ai_persona_mode = COALESCE(?, ai_persona_mode),
          ai_allowed_topics = COALESCE(?, ai_allowed_topics),
          ai_custom_prompt = COALESCE(?, ai_custom_prompt),
          ai_config = COALESCE(?, ai_config)
          WHERE id = ?`,
    args: [
      name,
      domain || null,
      ownerEmail,
      businessType || null,
      JSON.stringify(enabledModules),
      JSON.stringify(initialKyc),
      templateId,
      description || null,
      finalLogoUrl || null,
      heroTitle || null,
      heroSubtitle || null,
      JSON.stringify(phoneNumbers),
      addressText || null,
      locationUrl || null,
      instagramUrl || null,
      telegramUrl || null,
      whatsappUrl || null,
      JSON.stringify({
        instagram: instagramUrl,
        telegram: telegramUrl,
        whatsapp: whatsappUrl,
      }),
      tomanRate,
      JSON.stringify(themeResult.theme),
      status,
      expiryDate || null,
      displaySettings.showHeaderWidget,
      displaySettings.showChart,
      displaySettings.chartType,
      displaySettings.chartColor,
      displaySettings.enabledCurrencies,
      aiConfig?.mode ?? null,
      aiConfig?.allowedTopics ?? null,
      aiConfig?.customPrompt ?? null,
      aiConfig ? JSON.stringify(aiConfig) : null,
      id,
    ],
  });
  if (result.rowsAffected === 0) {
    return { error: "فروشگاه پیدا نشد." };
  }
  if (aiProviders?.length) await saveTenantAiProviders(id, aiProviders);
  await saveMarketOverrides(id, formData);

  revalidatePath("/master-admin");
  revalidatePath("/", "layout");
  revalidatePath("/[tenant_slug]", "page");
  return { success: "اطلاعات فروشگاه ذخیره شد." };
}

export async function pingTenantAiProvider(input: {
  provider: TenantAiProviderId;
  apiKey: string;
  model: string;
  tenantId?: string;
}): Promise<{ ok: boolean; message: string }> {
  await getSuperAdminContext();
  if (
    !TENANT_AI_PROVIDER_IDS.includes(input.provider) ||
    (!input.apiKey.trim() && !input.tenantId) ||
    input.apiKey.length > 500 ||
    input.model.length > 200
  ) {
    return { ok: false, message: "اطلاعات اتصال معتبر نیست." };
  }
  const endpoints: Record<TenantAiProviderId, string> = {
    groq: "https://api.groq.com/openai/v1/models",
    mistral: "https://api.mistral.ai/v1/models",
    openrouter: "https://openrouter.ai/api/v1/models",
    custom: "https://api.openai.com/v1/models",
  };
  try {
    if (input.tenantId) {
      const config = {
        ...await getProviderForPing(
          input.tenantId,
          input.provider,
          input.apiKey || undefined,
        ),
        model: input.model,
      };
      const result = await pingProvider(config);
      await recordProviderPing(input.tenantId, input.provider, true, null);
      return { ok: true, message: `اتصال برقرار است (${result.latencyMs}ms).` };
    }
    const response = await fetch(endpoints[input.provider], {
      headers: { Authorization: `Bearer ${input.apiKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return { ok: false, message: `اتصال ناموفق (${response.status})` };
    return { ok: true, message: "اتصال برقرار است." };
  } catch (error) {
    if (input.tenantId) {
      await recordProviderPing(
        input.tenantId,
        input.provider,
        false,
        error instanceof Error ? error.message : "اتصال ناموفق",
      ).catch(() => undefined);
    }
    return { ok: false, message: "سرویس در دسترس نیست." };
  }
}

export async function saveGlobalBanner(
  _previousState: TenantActionState,
  formData: FormData,
): Promise<TenantActionState> {
  await getSuperAdminContext();
  const bannerText = readText(formData, "banner_text");
  if (bannerText.length > 500) {
    return { error: "متن بنر نباید بیشتر از ۵۰۰ نویسه باشد." };
  }
  await db.execute({
    sql: `INSERT INTO master_settings (id, banner_text) VALUES ('global', ?)
          ON CONFLICT(id) DO UPDATE SET banner_text = excluded.banner_text`,
    args: [bannerText],
  });
  revalidatePath("/master-admin");
  revalidatePath("/", "layout");
  return { success: "بنر سراسری ذخیره شد." };
}

export async function saveMasterTool(
  _previousState: TenantActionState,
  formData: FormData,
): Promise<TenantActionState> {
  await getSuperAdminContext();
  const id = readText(formData, "id");
  const name = readText(formData, "name");
  const url = readText(formData, "url");
  const icon = readText(formData, "icon");
  const orderInput = readText(formData, "order");
  const order = orderInput ? Number(orderInput) : 0;
  if (!name || name.length > 100) {
    return { error: "نام ابزار را وارد کنید (حداکثر ۱۰۰ نویسه)." };
  }
  if (!isHttpUrl(url)) {
    return { error: "نشانی ابزار باید یک URL معتبر با http یا https باشد." };
  }
  if (!icon || icon.length > 20 || !Number.isInteger(order) || order < 0) {
    return { error: "آیکن یا ترتیب نمایش معتبر نیست." };
  }

  if (id) {
    const result = await db.execute({
      sql: `UPDATE master_tools SET name = ?, url = ?, icon = ?, "order" = ?
            WHERE id = ?`,
      args: [name, url, icon, order, id],
    });
    if (result.rowsAffected === 0) {
      return { error: "ابزار پیدا نشد." };
    }
  } else {
    await db.execute({
      sql: `INSERT INTO master_tools (id, name, url, icon, "order")
            VALUES (?, ?, ?, ?, ?)`,
      args: [crypto.randomUUID(), name, url, icon, order],
    });
  }
  revalidatePath("/master-admin");
  revalidatePath("/master-admin/tools");
  return { success: "ابزار ذخیره شد." };
}

export async function deleteMasterTool(formData: FormData): Promise<void> {
  await getSuperAdminContext();
  const id = readText(formData, "id");
  if (!id) {
    throw new Error("شناسه ابزار معتبر نیست.");
  }
  const result = await db.execute({
    sql: "DELETE FROM master_tools WHERE id = ?",
    args: [id],
  });
  if (result.rowsAffected === 0) {
    throw new Error("ابزار پیدا نشد.");
  }
  revalidatePath("/master-admin");
  revalidatePath("/master-admin/tools");
}

export async function impersonateTenant(formData: FormData): Promise<never> {
  await getSuperAdminContext();
  const tenantId = readText(formData, "tenant_id");
  if (!tenantId) {
    throw new Error("شناسه فروشگاه معتبر نیست.");
  }
  const tenant = await db.execute({
    sql: "SELECT id FROM tenants WHERE id = ?",
    args: [tenantId],
  });
  if (!tenant.rows.length) {
    throw new Error("فروشگاه پیدا نشد.");
  }
  await setImpersonatedTenant(tenantId);
  redirect("/admin");
}

export async function stopImpersonatingTenant(): Promise<never> {
  await getSuperAdminContext();
  await clearImpersonatedTenant();
  redirect("/master-admin");
}

export async function savePlatformSettings(
  _previousState: TenantActionState,
  formData: FormData,
): Promise<TenantActionState> {
  await getSuperAdminContext();
  const name = readText(formData, "platform_name");
  const url = readText(formData, "platform_url");
  if (!name || name.length > 100) {
    return { error: "نام پلتفرم را وارد کنید (حداکثر ۱۰۰ نویسه)." };
  }
  if (url && !isHttpUrl(url)) {
    return { error: "نشانی پلتفرم باید یک URL معتبر با http یا https باشد." };
  }
  await db.batch(
    [
      {
        sql: `INSERT INTO platform_settings (key, value) VALUES ('platform_name', ?)
              ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        args: [name],
      },
      {
        sql: `INSERT INTO platform_settings (key, value) VALUES ('platform_url', ?)
              ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        args: [url],
      },
    ],
    "write",
  );
  revalidatePath("/master-admin");
  revalidatePath("/", "layout");
  return { success: "تنظیمات برند پلتفرم ذخیره شد." };
}

export async function savePlatformAiSettings(
  _previousState: TenantActionState,
  formData: FormData,
): Promise<TenantActionState> {
  await getSuperAdminContext();
  const apiKey = readText(formData, "platform_ai_api_key");
  const baseUrl = readText(formData, "platform_ai_base_url");
  const model = readText(formData, "platform_ai_model");
  const mediaModel = readText(formData, "platform_ai_media_model");
  const codingModel = readText(formData, "platform_ai_coding_model");
  const enabled = formData.get("platform_ai_enabled") === "on";
  const backupKeys = readText(formData, "platform_ai_backup_keys")
    .split(/\r?\n/)
    .map((key) => key.trim())
    .filter(Boolean);
  if (
    backupKeys.length > 8 ||
    backupKeys.some((key) => key.length > 500 || !key.startsWith("sk-apx"))
  ) {
    return {
      error:
        "عنوان کلیدهای پشتیبان باید با sk-apx شروع شود و حداکثر ۸ کلید باشد.",
    };
  }
  if (
    apiKey.length > 500 ||
    (apiKey && !apiKey.startsWith("sk-apx")) ||
    (!model || (model !== APINEX_AUTO_MODEL && model.length > 200)) ||
    mediaModel.length > 200 ||
    codingModel.length > 200 ||
    !isHttpUrl(baseUrl)
  ) {
    return {
      error:
        apiKey && !apiKey.startsWith("sk-apx")
          ? "کلید باید از apinex.bond/keys ساخته شده و با sk-apx شروع شود."
          : "اطلاعات اتصال APInex معتبر نیست.",
    };
  }
  try {
    await savePlatformAiProvider({
      provider: "custom",
      apiKey: apiKey || undefined,
      baseUrl,
      model,
      mediaModel: mediaModel || undefined,
      codingModel: codingModel || undefined,
      backupKeys: backupKeys.length ? backupKeys : undefined,
      priority: 0,
      enabled,
    });
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "ذخیره تنظیمات APInex ناموفق بود.",
    };
  }
  revalidatePath("/master-admin");
  return {
    success: "کلید APInex برای همه فروشگاه‌ها با موفقیت ذخیره شد.",
  };
}

const PLATFORM_PROVIDER_FORM_IDS = ["groq", "mistral", "openrouter"] as const;
type PlatformProviderFormId = (typeof PLATFORM_PROVIDER_FORM_IDS)[number];

export async function savePlatformAiProviders(
  _previousState: TenantActionState,
  formData: FormData,
): Promise<TenantActionState> {
  await getSuperAdminContext();
  const stored = await Promise.all(
    PLATFORM_PROVIDER_FORM_IDS.map((provider) => getPlatformAiProvider(provider)),
  );
  const storedHasKey = new Map(stored.map((item) => [item.id, item.hasKey]));
  const rows: Array<{
    provider: PlatformProviderFormId;
    apiKey: string;
    backupKeys: string[];
    model: string;
    priority: number;
    enabled: boolean;
  }> = [];
  for (const provider of PLATFORM_PROVIDER_FORM_IDS) {
    const apiKey = readText(formData, `platform_${provider}_api_key`);
    const model = readText(formData, `platform_${provider}_model`);
    const priority = Number(
      readText(formData, `platform_${provider}_priority`) || "1",
    );
    const enabled = formData.get(`platform_${provider}_enabled`) === "on";
    const hasKey = storedHasKey.get(provider) === true;
    const backupKeys = readText(formData, `platform_${provider}_backup_keys`)
      .split(/\r?\n/)
      .map((key) => key.trim())
      .filter(Boolean);
    if (
      apiKey.length > 500 ||
      model.length > 200 ||
      backupKeys.length > 8 ||
      backupKeys.some((key) => key.length > 500) ||
      (enabled && !apiKey && !hasKey) ||
      (enabled && !model) ||
      !Number.isInteger(priority) ||
      priority < 1 ||
      priority > 99
    ) {
      return {
        error:
          "تنظیمات سرویس‌دهنده‌های دیگر معتبر نیست؛ برای هر سرویس فعال، کلید و مدل لازم است.",
      };
    }
    rows.push({ provider, apiKey, backupKeys, model, priority, enabled });
  }
  try {
    for (const row of rows) {
      await savePlatformAiProvider({
        provider: row.provider,
        apiKey: row.apiKey || undefined,
        baseUrl: PROVIDER_DEFAULTS[row.provider].baseUrl,
        model: row.model || PROVIDER_DEFAULTS[row.provider].model,
        backupKeys: row.backupKeys.length ? row.backupKeys : undefined,
        priority: row.priority,
        enabled: row.enabled,
      });
    }
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "ذخیره سرویس‌دهنده‌های هوش مصنوعی ناموفق بود.",
    };
  }
  revalidatePath("/master-admin");
  return { success: "کلید و مدل سرویس‌دهنده‌های هوش مصنوعی ذخیره شد." };
}

export async function saveInstagramReaderToken(
  _previousState: TenantActionState,
  formData: FormData,
): Promise<TenantActionState> {
  await getSuperAdminContext();
  const token = readText(formData, "instagram_reader_token");
  if (!token || token.length > 300) {
    return { error: "توکن خواندن پیج معتبر نیست." };
  }
  try {
    await saveEncryptedPlatformValue("instagram_reader_token", token);
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "ذخیره توکن ناموفق بود.",
    };
  }
  revalidatePath("/master-admin");
  return { success: "توکن خواندن پیج اینستاگرام ذخیره شد." };
}

export async function saveSiteScreenshotSettings(
  _previousState: TenantActionState,
  formData: FormData,
): Promise<TenantActionState> {
  await getSuperAdminContext();
  const accountId = readText(formData, "site_screenshot_account_id");
  const token = readText(formData, "site_screenshot_token");
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(accountId)) {
    return { error: "شناسهٔ حساب کلودفلر معتبر نیست." };
  }
  if (token.length > 400) {
    return { error: "توکن دیدن سایت معتبر نیست." };
  }
  try {
    await saveEncryptedPlatformValue("site_screenshot_account_id", accountId);
    if (token) {
      await saveEncryptedPlatformValue("site_screenshot_token", token);
    }
  } catch (error) {
    return {
      error:
        error instanceof Error ? error.message : "ذخیره تنظیم دیدن سایت ناموفق بود.",
    };
  }
  revalidatePath("/master-admin");
  return {
    success: token
      ? "شناسهٔ حساب و توکن دیدن سایت ذخیره شد."
      : "شناسهٔ حساب ذخیره شد. توکن قبلی حفظ شد.",
  };
}

export async function listAllPlatformAiModels(): Promise<{  groups: Array<{ label: string; models: string[] }>;
  sources: Array<{ label: string; ok: boolean; count: number; error?: string }>;
}> {
  await getSuperAdminContext();
  const result = await listPlatformModelCatalog();
  return {
    groups: result.groups,
    sources: result.sources.map(({ label, ok, count, error }) => ({
      label,
      ok,
      count,
      error,
    })),
  };
}

export async function pingPlatformAiProviderById(input: {
  provider: TenantAiProviderId;
  apiKey: string;
  model: string;
}): Promise<{ ok: boolean; message: string }> {
  await getSuperAdminContext();
  if (
    !PLATFORM_PROVIDER_FORM_IDS.includes(input.provider as PlatformProviderFormId) ||
    input.apiKey.length > 500 ||
    input.model.length > 200
  ) {
    return { ok: false, message: "اطلاعات اتصال معتبر نیست." };
  }
  try {
    const config = await getPlatformProviderForPing(input.provider, {
      apiKey: input.apiKey || undefined,
      baseUrl: PROVIDER_DEFAULTS[input.provider].baseUrl,
      model: input.model || undefined,
    });
    const result = await pingProvider(config);
    return {
      ok: true,
      message: `اتصال برقرار است؛ مدل ${result.model} (${result.latencyMs}ms).`,
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error ? error.message : "سرویس در دسترس نیست.",
    };
  }
}

export async function saveMasterAiSettings(
  _previousState: TenantActionState,
  formData: FormData,
): Promise<TenantActionState> {
  await getSuperAdminContext();
  const assistantName = readText(formData, "master_ai_name");
  const personality = readText(formData, "master_ai_personality");
  const instructions = readText(formData, "master_ai_instructions");
  const temperature = Number(readText(formData, "master_ai_temperature"));
  const temperatureLimit = Number(readText(formData, "master_ai_temperature_limit"));
  const maxTokens = Number(readText(formData, "master_ai_max_tokens"));
  const model = readText(formData, "master_ai_model").slice(0, 120);
  const selectedCapabilities = formData
    .getAll("master_ai_capability")
    .filter((item): item is string => typeof item === "string");

  if (
    !assistantName || assistantName.length > 80 ||
    personality.length > 2000 || instructions.length > 8000 ||
    !Number.isFinite(temperatureLimit) || temperatureLimit < 0 || temperatureLimit > 2 ||
    !Number.isFinite(temperature) || temperature < 0 || temperature > temperatureLimit ||
    !Number.isInteger(maxTokens) || maxTokens < 300 || maxTokens > 4000 ||
    selectedCapabilities.some(
      (item) => !(MASTER_AI_CAPABILITIES as readonly string[]).includes(item),
    )
  ) {
    return { error: "تنظیمات دستیار مستر معتبر نیست؛ محدوده‌ها را بررسی کنید." };
  }

  const settings = parseMasterAiSettings({
    enabled: formData.get("master_ai_enabled") === "on",
    model,
    assistantName,
    personality,
    instructions,
    capabilities: selectedCapabilities,
    temperature,
    temperatureLimit,
    maxTokens,
  });
  await db.execute({
    sql: `INSERT INTO platform_settings (key, value) VALUES (?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    args: [MASTER_AI_SETTINGS_KEY, JSON.stringify(settings)],
  });
  revalidatePath("/master-admin");
  return { success: "شخصیت و دستورهای دستیار مستر ادمین ذخیره شد." };
}

export async function pingPlatformAiProvider(input: {
  apiKey: string;
  baseUrl: string;
  model: string;
}): Promise<{ ok: boolean; message: string }> {
  await getSuperAdminContext();
  if (
    input.apiKey.length > 500 ||
    input.model.length > 200 ||
    !isHttpUrl(input.baseUrl)
  ) {
    return { ok: false, message: "اطلاعات اتصال APInex معتبر نیست." };
  }
  try {
    const config = await getPlatformProviderForPing("custom", input);
    const result = await pingProvider(config);
    return {
      ok: true,
      message: `اتصال APInex برقرار است؛ مدل ${result.model} (${result.latencyMs}ms).`,
    };
  } catch (error) {
    return {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : "آزمون اتصال APInex ناموفق بود.",
    };
  }
}

export async function listPlatformAiModels(input: {
  apiKey: string;
  baseUrl: string;
}): Promise<{ models: string[]; freeModels?: string[]; mediaModels?: string[]; codingModels?: string[]; recommendedMediaModel?: string; recommendedCodingModel?: string; recommendedFreeMediaModel?: string; recommendedFreeCodingModel?: string; error?: string }> {
  await getSuperAdminContext();
  try {
    const config = await getPlatformProviderForPing("custom", input);
    return await listProviderModelCatalog(config);
  } catch (error) {
    return {
      models: [],
      freeModels: [],
      mediaModels: [],
      codingModels: [],
      error:
        error instanceof Error
          ? error.message
          : "دریافت مدل‌های APInex ناموفق بود.",
    };
  }
}

export async function detectPlatformTemperatureLimit(input: {
  model: string;
}): Promise<{ ok: boolean; limit?: number; model?: string; message: string }> {
  await getSuperAdminContext();
  try {
    if (typeof input.model !== "string" || input.model.length > 200) {
      throw new Error("شناسهٔ مدل برای تشخیص معتبر نیست.");
    }
    const provider = await getPlatformProviderForPing("custom", { model: input.model });
    const result = await detectProviderTemperatureLimit(provider);
    return {
      ok: true,
      limit: result.limit,
      model: result.model,
      message: `سقف پذیرفته‌شده برای مدل ${result.model}: ${result.limit.toFixed(1)}. سقف تا گام ۰٫۱ آزموده شد.`,
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "تشخیص سقف دما ناموفق بود.",
    };
  }
}

export async function signOut() {
  await clearImpersonatedTenant();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }

  redirect("/login");
}

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function normalizeDomainInput(value: string): string {
  return normalizeTenantDomain(value)
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/\.$/, "")
    .replace(/:\d+$/, "");
}

function readDisplaySettings(formData: FormData) {
  const hasMarketSettings =
    formData.has("chart_type") || formData.has("chart_color");
  const chartType = readText(formData, "chart_type") || "line";
  const chartColor = readText(formData, "chart_color") || "#d4af37";
  const enabledCurrencies = readText(formData, "enabled_currencies");
  try {
    const parsed: unknown = JSON.parse(enabledCurrencies);
    if (
      !["line", "bar"].includes(chartType) ||
      !isThemeColor(chartColor) ||
      !Array.isArray(parsed) ||
      parsed.some((item) => typeof item !== "string")
    ) {
      return null;
    }
    return {
      showHeaderWidget:
        hasMarketSettings && formData.get("show_header_widget") ? 1 : 0,
      showChart:
        formData.has("show_chart")
          ? formData.get("show_chart")
            ? 1
            : 0
          : 0,
      chartType,
      chartColor,
      enabledCurrencies,
    };
  } catch {
    return null;
  }
}

async function readThemeSettings(
  formData: FormData,
  tenantId: unknown,
): Promise<{ theme: ThemeSettings | null; error?: string }> {
  const primary = readText(formData, "theme_primary");
  const background = readText(formData, "theme_background");
  const text = readText(formData, "theme_text");
  const accent = readText(formData, "theme_accent");
  const card = readText(formData, "theme_card");
  const surface = readText(formData, "theme_surface");
  const muted = readText(formData, "theme_muted");
  const border = readText(formData, "theme_border");
  const existingImage = readText(formData, "theme_bg_image_url");
  const opacityText = readText(formData, "theme_bg_opacity");
  const opacity = opacityText ? Number(opacityText) : 45;
  const glassEffectText = readText(formData, "theme_glass_effect");
  const glassEffect = glassEffectText || "strong";
  const paletteMode =
    formData.get("theme_palette_mode") === "custom" ? "custom" : "preset";
  const image = formData.get("theme_bg_image");
  if (
    !isThemeColor(primary) ||
    !isThemeColor(background) ||
    !isThemeColor(text) ||
    !isThemeColor(accent) ||
    !isThemeColor(card) ||
    !isThemeColor(surface) ||
    !isThemeColor(muted) ||
    !isThemeColor(border) ||
    !["none", "subtle", "strong"].includes(glassEffect) ||
    !Number.isInteger(opacity) ||
    opacity < 0 ||
    opacity > 100
  ) {
    return { theme: null };
  }
  let layout = DEFAULT_STOREFRONT_LAYOUT;
  const layoutTenantId = typeof tenantId === "string" ? tenantId.trim() : "";
  if (layoutTenantId) {
    try {
      const currentTheme = await db.execute({
        sql: "SELECT theme_settings FROM tenants WHERE id = ? LIMIT 1",
        args: [layoutTenantId],
      });
      layout = parseThemeSettings(
        currentTheme.rows[0]?.theme_settings ?? DEFAULT_THEME_SETTINGS,
      ).layout;
    } catch {
      layout = DEFAULT_STOREFRONT_LAYOUT;
    }
  }
  let bgImageUrl = existingImage || null;
  if (formData.get("theme_bg_image_clear") === "on") {
    bgImageUrl = null;
  }
  if (image instanceof File && image.size > 0) {
    const extensions = new Map([
      ["image/jpeg", "jpg"],
      ["image/png", "png"],
      ["image/webp", "webp"],
      ["image/avif", "avif"],
    ]);
    const extension = extensions.get(image.type);
    if (!extension || image.size > 5 * 1024 * 1024) {
      return { theme: null, error: "تصویر پس‌زمینه باید JPEG، PNG، WebP یا AVIF و حداکثر ۵ مگابایت باشد." };
    }
    if (typeof tenantId !== "string" || !tenantId.trim()) {
      return { theme: null, error: "شناسه فروشگاه معتبر نیست." };
    }
    const supabase = await getSupabaseAdminClient();
    const { data: bucket, error: bucketError } =
      await supabase.storage.getBucket("products");
    if (bucketError) {
      throw new Error(`باکت products در Supabase Storage در دسترس نیست: ${bucketError.message}`);
    }
    if (!bucket.public) {
      throw new Error("برای نمایش تصویر پس‌زمینه، باکت products باید عمومی باشد.");
    }
    const { data, error } = await supabase.storage
      .from("products")
      .upload(`${tenantId}/backgrounds/${crypto.randomUUID()}.${extension}`, image, {
        contentType: image.type,
        upsert: false,
      });
    if (error) {
      throw new Error(`بارگذاری تصویر پس‌زمینه انجام نشد: ${error.message}`);
    }
    bgImageUrl = supabase.storage.from("products").getPublicUrl(data.path).data.publicUrl;
  } else if (existingImage && !isHttpUrl(existingImage)) {
    return { theme: null };
  }
  return {
    theme: {
      paletteMode,
      useTemplatePalette: paletteMode === "preset",
      primary,
      background,
      text,
      accent,
      card,
      surface,
      muted,
      border,
      bgImageUrl,
      bgOpacity: opacity,
      glassEffect: glassEffect as "none" | "subtle" | "strong",
      copy: parseStorefrontCopy(
        Object.fromEntries(
          STOREFRONT_COPY_FIELDS.map(({ key }) => [
            key,
            readText(formData, `copy_${key}`),
          ]),
        ),
      ),
      layout,
    },
  };
}

function readTenantStatus(
  formData: FormData,
): "active" | "trial" | "suspended" | null {
  const status = readText(formData, "status");
  return status === "active" || status === "trial" || status === "suspended"
    ? status
    : null;
}

function readTemplateId(
  formData: FormData,
): "luxury" | "minimal" | "classic" | "medical" | "tourism" | "corporate" | null {
  const templateId = readText(formData, "template_id");
  return templateId === "luxury" ||
    templateId === "minimal" ||
    templateId === "classic" ||
    templateId === "medical" ||
    templateId === "tourism" ||
    templateId === "corporate"
    ? templateId
    : null;
}

function filterForBusiness(
  businessType: string,
  modules: TenantModule[] | null,
): TenantModule[] | null {
  return modules && filterModulesForBusiness(businessType, modules);
}

function readTenantModules(formData: FormData): TenantModule[] | null {
  if (formData.get("enabled_modules_present") !== "1") {
    return null;
  }
  const values = formData.getAll("enabled_modules");
  // An explicitly submitted checkbox list replaces the previous module set.
  // Missing modules mean disabled, rather than falling back to legacy modules.
  if (
    !values.every(
      (value): value is string =>
        typeof value === "string" &&
        TENANT_MODULES.includes(value as TenantModule),
    )
  ) {
    return null;
  }
  return [...new Set(values)] as TenantModule[];
}

function readOptionalPositiveNumber(
  formData: FormData,
  key: string,
): number | null | false {
  const value = readText(formData, key);
  if (!value) return null;
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : false;
}

function readTenantAiProviders(formData: FormData): TenantAiProvider[] | null {
  const providers: TenantAiProvider[] = [];
  for (const provider of TENANT_AI_PROVIDER_IDS) {
    const apiKey = readText(formData, `ai_${provider}_api_key`);
    const model = readText(formData, `ai_${provider}_model`);
    const priority = Number(readText(formData, `ai_${provider}_priority`) || "1");
    const enabled = formData.get(`ai_${provider}_enabled`) === "on";
    const hasKey = formData.get(`ai_${provider}_has_key`) === "1";
    if (
      apiKey.length > 500 ||
      model.length > 200 ||
      (enabled && (!apiKey && !hasKey) || (enabled && !model)) ||
      !Number.isInteger(priority) ||
      priority < 1 ||
      priority > 99
    ) {
      return null;
    }
    providers.push({ provider, apiKey, hasKey, model, priority, enabled });
  }
  return providers;
}

function readTenantAiConfig(formData: FormData): TenantAiConfig | null {
  const parsed = parseTenantAiConfig({
      mode: readText(formData, "ai_config_mode"),
      scope: readText(formData, "ai_config_scope"),
      assistantName: readText(formData, "ai_config_assistant_name"),
      expertise: readText(formData, "ai_config_expertise"),
      allowedTopics: readText(formData, "ai_config_allowed_topics"),
      forbiddenTopics: readText(formData, "ai_config_forbidden_topics"),
      customPrompt: readText(formData, "ai_config_custom_prompt"),
      audience: readText(formData, "ai_config_audience"),
      tone: readText(formData, "ai_config_tone"),
      responseLength: readText(formData, "ai_config_response_length"),
      knowledge: readText(formData, "ai_config_knowledge"),
      dailyMessageLimit: Number(
        readText(formData, "ai_config_daily_message_limit") || "30",
      ),
      allowGeneralKnowledge:
        readText(formData, "ai_config_knowledge") === "broad",
      requireNoGuessing: formData.get("ai_config_no_guessing") === "on",
      citeUncertainty:
        formData.get("ai_config_cite_uncertainty") === "on",
      useCatalog: formData.get("ai_config_use_catalog") === "on",
      useContactInfo: formData.get("ai_config_use_contact") === "on",
      contentSeo: formData.get("ai_config_content_seo") === "on",
      contentMarkdown:
        formData.get("ai_config_content_markdown") === "on",
      contentProductPrompt: readText(
        formData,
        "ai_config_product_prompt",
      ),
      contentArticlePrompt: readText(
        formData,
        "ai_config_article_prompt",
      ),
      contentReelPrompt: readText(
        formData,
        "ai_config_reel_prompt",
      ),
      allowAiBooking: formData.get("ai_config_allow_booking") === "on",
      capabilities: formData.has("ai_caps_present")
        ? TENANT_AI_CAPABILITIES.filter(
            (capability) => formData.get(`ai_cap_${capability}`) === "on",
          )
        : undefined,
  });
  if (
    parsed.customPrompt.length > 12000 ||
    parsed.contentProductPrompt.length > 12000 ||
    parsed.contentArticlePrompt.length > 12000 ||
    parsed.contentReelPrompt.length > 12000
  ) {
    return null;
  }
  return parsed;
}

async function saveTenantAiProviders(
  tenantId: string,
  providers: TenantAiProvider[],
): Promise<void> {
  for (const provider of providers) {
    await saveTenantProvider(tenantId, {
      provider: provider.provider,
      apiKey: provider.apiKey || undefined,
      baseUrl: PROVIDER_DEFAULTS[provider.provider].baseUrl,
      model: provider.model || PROVIDER_DEFAULTS[provider.provider].model,
      priority: provider.priority,
      enabled: provider.enabled,
    });
  }

}

async function saveMarketOverrides(
  tenantId: string,
  formData: FormData,
): Promise<void> {
  const keys = ["USD", "EUR", "AED", "TRY", "CNY", "XAU", "18K"];
  for (const key of keys) {
    const raw = readText(formData, `market_override_${key}`);
    if (!raw) {
      await db.execute({
        sql: "DELETE FROM market_price_overrides WHERE tenant_id = ? AND key = ?",
        args: [tenantId, key],
      });
      continue;
    }
    const value = Number(raw);
    if (!Number.isFinite(value) || value <= 0) {
      throw new Error(`قیمت دستی ${key} معتبر نیست.`);
    }
    await db.execute({
      sql: `INSERT INTO market_price_overrides
                (tenant_id, key, value)
              VALUES (?, ?, ?)
              ON CONFLICT(tenant_id, key) DO UPDATE SET
                value = excluded.value,
                updated_at = datetime('now')`,
      args: [tenantId, key, value],
    });
  }
}

function readInitialKyc(formData: FormData): Record<string, string> | null {
  const values = {
    full_name: readText(formData, "kyc_full_name"),
    national_id: readText(formData, "kyc_national_id"),
    address: readText(formData, "kyc_address"),
    phone: readText(formData, "kyc_phone"),
  };
  if (
    Object.values(values).some((value) => value.length > 1000) ||
    (values.phone && values.phone.length > 40) ||
    (values.national_id && values.national_id.length > 30)
  ) {
    return null;
  }
  return values;
}

async function uploadTenantLogo(
  formData: FormData,
  tenantId: string,
): Promise<{ url: string | null; error?: string }> {
  const file = formData.get("logo_file");
  if (!(file instanceof File) || file.size === 0) {
    const url = readText(formData, "logo_url");
    if (url && !isHttpUrl(url)) {
      return { url: null, error: "نشانی لوگو باید با http یا https شروع شود." };
    }
    return { url: url || null };
  }
  const extensions = new Map([
    ["image/jpeg", "jpg"],
    ["image/png", "png"],
    ["image/webp", "webp"],
    ["image/avif", "avif"],
  ]);
  const extension = extensions.get(file.type);
  if (!extension || file.size > 5 * 1024 * 1024) {
    return { url: null, error: "لوگو باید تصویر JPEG، PNG، WebP یا AVIF و حداکثر ۵ مگابایت باشد." };
  }
  const supabase = await getSupabaseAdminClient();
  const { data: bucket, error: bucketError } =
    await supabase.storage.getBucket("products");
  if (bucketError) {
    throw new Error(`باکت products در Supabase Storage در دسترس نیست: ${bucketError.message}`);
  }
  if (!bucket.public) {
    throw new Error("برای نمایش لوگوی فروشگاه، باکت products باید عمومی باشد.");
  }
  const { data, error } = await supabase.storage
    .from("products")
    .upload(`${tenantId}/logos/${crypto.randomUUID()}.${extension}`, file, {
      contentType: file.type,
      upsert: false,
    });
  if (error) {
    throw new Error(`بارگذاری لوگو انجام نشد: ${error.message}`);
  }
  return {
    url: supabase.storage.from("products").getPublicUrl(data.path).data.publicUrl,
  };
}

function isEmail(value: string): boolean {
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function isCustomerEmail(email: string): Promise<boolean> {
  const result = await db.execute({
    sql: "SELECT 1 FROM profiles WHERE lower(trim(email)) = ? AND role = 'customer' LIMIT 1",
    args: [email],
  });
  return result.rows.length > 0;
}

function readExpiryDate(formData: FormData): string | null | false {
  const value = readText(formData, "expiry_date");
  if (!value) {
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
    ? value
    : false;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
