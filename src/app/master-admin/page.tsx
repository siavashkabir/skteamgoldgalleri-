import { Suspense } from "react";
import { db } from "@/lib/db";
import { getSuperAdminContext } from "@/lib/admin-context";
import {
  DEFAULT_STORE_SLUG,
  DEFAULT_TENANT_ID,
} from "@/lib/storefront-types";
import { getTenantSiteUrl } from "@/lib/tenant-domain";
import { getBusinessCategoryOptions } from "@/lib/business-categories";
import AddTenantDialog from "./add-tenant-dialog";
import EditTenantDialog from "./edit-tenant-dialog";
import PlatformSettingsForm from "./platform-settings-form";
import PlatformAiSettingsForm from "./platform-ai-settings-form";
import GlobalBannerForm from "./global-banner-form";
import MasterAiSettingsForm from "./master-ai-settings-form";
import PlatformAiProvidersForm, {
  type PlatformProviderRow,
} from "./platform-ai-providers-form";
import InstagramReaderForm from "./instagram-reader-form";
import SiteScreenshotForm from "./site-screenshot-form";
import MasterAdminAssistant from "./master-admin-assistant";
import { impersonateTenant, signOut } from "./actions";
import Link from "next/link";
import { parseThemeSettings, type ThemeSettings } from "@/lib/theme-settings";
import { parseTenantModules, type TenantModule } from "@/lib/tenant-modules";
import {
  APINEX_AUTO_MODEL,
  parseTenantAiConfig,
  parseTenantAiProviders,
  type TenantAiConfig,
  type TenantAiProvider,
} from "@/lib/tenant-ai";
import {
  getPlatformAiProvider,
  listPlatformAiProviders,
  readEncryptedPlatformValue,
} from "@/lib/ai-gateway";
import { parseMasterAiSettings } from "@/lib/master-ai-settings";

export const dynamic = "force-dynamic";

type Tenant = {
  id: string;
  name: string;
  domain: string | null;
  ownerEmail: string;
  templateId: "luxury" | "minimal" | "classic" | "medical" | "tourism" | "corporate";
  businessType: string;
  enabledModules: TenantModule[];
  kycData: Record<string, string>;
  createdAt: string;
  description: string;
  logoUrl: string;
  heroTitle: string;
  heroSubtitle: string;
  phoneNumbers: string;
  addressText: string;
  locationUrl: string;
  instagramUrl: string;
  telegramUrl: string;
  whatsappUrl: string;
  tomanRate: string;
  themeSettings: ThemeSettings;
  status: "active" | "trial" | "suspended";
  expiryDate: string;
  aiProviders: TenantAiProvider[];
  aiConfig: TenantAiConfig;
  showHeaderWidget: boolean;
  showChart: boolean;
  chartType: "line" | "bar";
  chartColor: string;
  enabledCurrencies: string[];
  marketOverrides: Record<string, number>;
};

type MasterTool = {
  id: string;
  name: string;
  url: string;
  icon: string;
};

export default function MasterAdminPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#10100f]" />}>
      <MasterAdminContent />
    </Suspense>
  );
}

async function MasterAdminContent() {
  const businessCategories = getBusinessCategoryOptions();
  const { email: accountEmail } = await getSuperAdminContext();

  const [
    result,
    platformResult,
    masterSettingsResult,
    toolsResult,
    aiProvidersResult,
    platformAiProvider,
  ] = await Promise.all([
    db.execute(`SELECT id, name, domain, owner_email, template_id, created_at, description, logo_url, hero_title,
                       hero_subtitle, phone_numbers, address_text, location_url,
                       instagram_url, telegram_url, whatsapp_url, toman_rate,
                       theme_settings, status, expiry_date, business_type,
                       enabled_modules, kyc_data, show_header_widget, show_chart,
                       chart_type, chart_color, enabled_currencies,
                       ai_persona_mode, ai_allowed_topics, ai_custom_prompt, ai_config
                FROM tenants ORDER BY created_at DESC`),
    db.execute("SELECT key, value FROM platform_settings"),
    db.execute("SELECT banner_text FROM master_settings WHERE id = 'global' LIMIT 1"),
    db.execute('SELECT id, name, url, icon FROM master_tools ORDER BY "order", name'),
    db.execute(`SELECT tenant_id, provider, enabled,
                      api_key_encrypted IS NOT NULL AS has_key, model, priority
                FROM ai_providers ORDER BY priority`),
    getPlatformAiProvider("custom"),
  ]);
  const platformAiProviders = await listPlatformAiProviders();
  const instagramReaderToken = await readEncryptedPlatformValue(
    "instagram_reader_token",
  ).catch(() => null);
  const siteScreenshotToken = await readEncryptedPlatformValue(
    "site_screenshot_token",
  ).catch(() => null);
  const siteScreenshotAccountId = await readEncryptedPlatformValue(
    "site_screenshot_account_id",
  ).catch(() => null);
  const platformProviderRows: PlatformProviderRow[] = (
    ["groq", "mistral", "openrouter"] as const
  ).map((id) => {
    const item = platformAiProviders.find((provider) => provider.id === id);
    return {
      provider: id,
      label: item?.label ?? id,
      model: item?.model ?? "",
      priority: item?.priority ?? 1,
      enabled: item?.enabled ?? false,
      hasKey: item?.hasKey ?? false,
      backupKeyCount: item?.backupKeyCount ?? 0,
    };
  });
  const masterModelChoices = [
    ...new Set(
      platformAiProviders
        .filter((provider) => provider.enabled && provider.hasKey)
        .map((provider) => provider.model)
        .filter(Boolean),
    ),
  ];
  const platformSettings = new Map(
    platformResult.rows.map((row) => [String(row.key), String(row.value)]),
  );
  const masterAiSettings = parseMasterAiSettings(
    platformSettings.get("master_ai_settings"),
  );
  const aiProvidersByTenant = new Map<string, TenantAiProvider[]>();
  const overrideResult = await db.execute(
    "SELECT tenant_id, key, value FROM market_price_overrides",
  );
  const overridesByTenant = new Map<string, Record<string, number>>();
  for (const row of overrideResult.rows) {
    const tenantId = String(row.tenant_id);
    const current = overridesByTenant.get(tenantId) ?? {};
    current[String(row.key)] = Number(row.value);
    overridesByTenant.set(tenantId, current);
  }
  for (const row of aiProvidersResult.rows) {
    const tenantId = String(row.tenant_id);
    const current = aiProvidersByTenant.get(tenantId) ?? [];
    current.push({
      provider: row.provider as TenantAiProvider["provider"],
      enabled: Number(row.enabled) === 1,
      apiKey: "",
      hasKey: Number(row.has_key) === 1,
      model: row.model == null ? "" : String(row.model),
      priority: Number(row.priority),
    });
    aiProvidersByTenant.set(tenantId, current);
  }
  const tenants: Tenant[] = result.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    domain: row.domain === null ? null : String(row.domain),
    ownerEmail: row.owner_email === null ? "" : String(row.owner_email),
    templateId: row.template_id === "minimal" ||
      row.template_id === "classic" ||
      row.template_id === "medical" ||
      row.template_id === "tourism" ||
      row.template_id === "corporate"
      ? row.template_id
      : "luxury",
    businessType: row.business_type === null ? "" : String(row.business_type),
    enabledModules: parseTenantModules(row.enabled_modules),
    kycData: parseKycData(row.kyc_data),
    createdAt: String(row.created_at),
    description: row.description === null ? "" : String(row.description),
    logoUrl: row.logo_url === null ? "" : String(row.logo_url),
    heroTitle: row.hero_title === null ? "" : String(row.hero_title),
    heroSubtitle: row.hero_subtitle === null ? "" : String(row.hero_subtitle),
    phoneNumbers: parsePhoneNumbers(row.phone_numbers).join("\n"),
    addressText: row.address_text === null ? "" : String(row.address_text),
    locationUrl: row.location_url === null ? "" : String(row.location_url),
    instagramUrl: row.instagram_url === null ? "" : String(row.instagram_url),
    telegramUrl: row.telegram_url === null ? "" : String(row.telegram_url),
    whatsappUrl: row.whatsapp_url === null ? "" : String(row.whatsapp_url),
    tomanRate: row.toman_rate === null ? "" : String(row.toman_rate),
    themeSettings: parseThemeSettings(row.theme_settings),
    status: row.status === "trial" || row.status === "suspended" ? row.status : "active",
    expiryDate: row.expiry_date === null ? "" : String(row.expiry_date),
    aiProviders: parseTenantAiProviders(aiProvidersByTenant.get(String(row.id))),
    aiConfig: parseTenantAiConfig(row.ai_config, {
      mode: row.ai_persona_mode,
      allowedTopics:
        row.ai_allowed_topics == null ? "" : String(row.ai_allowed_topics),
      customPrompt:
        row.ai_custom_prompt == null ? "" : String(row.ai_custom_prompt),
    }),
    showHeaderWidget: row.show_header_widget !== 0,
    showChart: row.show_chart !== 0,
    chartType: row.chart_type === "bar" ? "bar" : "line",
    chartColor:
      row.chart_color == null ? "#d4af37" : String(row.chart_color),
    enabledCurrencies: parseCurrencies(row.enabled_currencies),
    marketOverrides: overridesByTenant.get(String(row.id)) ?? {},
  }));
  const tools: MasterTool[] = toolsResult.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    url: String(row.url),
    icon: String(row.icon),
  }));
  const bannerText =
    masterSettingsResult.rows[0]?.banner_text == null
      ? ""
      : String(masterSettingsResult.rows[0].banner_text);
  return (
    <div className="min-h-screen bg-[#10100f] text-[#f5f2e9]">
      <div className="flex min-h-screen">
        <aside className="hidden w-[260px] shrink-0 flex-col border-l border-white/[0.07] bg-[#151514] px-5 py-7 lg:flex">
          <Link className="mb-12 flex items-center gap-3 px-2" href="/master-admin">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-[#e2c16d]/30 bg-[#d6ad56]/10 text-xl font-semibold text-[#e2c16d]">
              ت
            </span>
            <span>
              <span className="block text-sm font-semibold">پنل مدیریت مادر</span>
              <span className="mt-1 block text-[10px] tracking-[0.18em] text-[#77766e]">
                SK TEAM PLATFORM
              </span>
            </span>
          </Link>

          <p className="mb-3 px-3 text-[10px] font-semibold tracking-[0.16em] text-[#77766e]">
            فضای مدیریت
          </p>
          <nav aria-label="منوی اصلی" className="space-y-1">
            <a
              className="flex items-center gap-3 rounded-xl bg-[#d6ad56]/[0.10] px-3 py-3 text-sm font-medium text-[#e2c16d]"
              href="#overview"
            >
              <DashboardIcon />
              نمای کلی
            </a>
            <a
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-[#9c9a90] transition hover:bg-white/[0.04] hover:text-[#f5f2e9]"
              href="#tenants"
            >
              <StoreIcon />
              فروشگاه‌ها
            </a>
            <a
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-[#9c9a90] transition hover:bg-white/[0.04] hover:text-[#f5f2e9]"
              href="#central-ai-settings"
            >
              ◈
              تنظیمات هوش مصنوعی
            </a>
            <Link
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-[#9c9a90] transition hover:bg-white/[0.04] hover:text-[#f5f2e9]"
              href="/master-admin/tools"
            >
              ◈
              ابزارهای من
            </Link>
            <Link
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-[#9c9a90] transition hover:bg-white/[0.04] hover:text-[#f5f2e9]"
              href="/master-admin/system-guide"
            >
              ◉
              راهنمای سامانه
            </Link>
          </nav>

          <div className="mt-auto rounded-2xl border border-[#d6ad56]/10 bg-[#d6ad56]/[0.04] p-4">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[#d6ad56]/10 text-[#d6ad56]">
              <ShieldIcon />
            </div>
            <p className="text-xs font-medium text-[#e8dfc7]">
              فضای مدیریت مرکزی
            </p>
            <p className="mt-1.5 text-[11px] leading-5 text-[#898578]">
              همه فروشگاه‌ها را از یک پنل بررسی کنید.
            </p>
          </div>

          <form action={signOut} className="mt-5">
            <button className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-[#9c9a90] transition hover:bg-white/[0.04] hover:text-[#f5f2e9]">
              <LogoutIcon />
              خروج از حساب
            </button>
          </form>
        </aside>

        <main className="min-w-0 flex-1" id="overview">
          <header className="flex min-h-[76px] items-center justify-between border-b border-white/[0.07] px-5 sm:px-8 lg:px-10">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e2c16d]/25 bg-[#d6ad56]/10 text-lg font-semibold text-[#e2c16d] lg:hidden">
                ت
              </span>
              <div>
                <p className="text-sm font-semibold text-[#e9e5db]">
                  پنل مدیریت
                </p>
                <p className="mt-1 text-[11px] text-[#77766e]">
                  مدیریت یکپارچه فروشگاه‌ها
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-left text-xs text-[#9c9a90] sm:block">
                {accountEmail}
              </span>
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d6ad56]/25 bg-[#d6ad56]/10 text-sm font-semibold text-[#e2c16d]">
                {accountEmail.slice(0, 1).toLocaleUpperCase("fa-IR")}
              </span>
              <form action={signOut} className="lg:hidden">
                <button
                  aria-label="خروج از حساب"
                  className="rounded-lg p-2 text-[#969387] transition hover:bg-white/[0.05] hover:text-white"
                >
                  <LogoutIcon />
                </button>
              </form>
            </div>
          </header>

          <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
            <section className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="mb-2.5 text-xs font-medium text-[#d6ad56]">
                  {new Intl.DateTimeFormat("fa-IR", {
                    dateStyle: "full",
                  }).format(new Date())}
                </p>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                  نمای کلی
                </h1>
                <p className="mt-2 text-sm text-[#929085]">
                  وضعیت فروشگاه‌های متصل به پنل خود را بررسی کنید.
                </p>
              </div>
              <AddTenantDialog categories={businessCategories} />
            </section>

            <section
              aria-label="آمار کلی"
              className="mb-8 grid gap-4 sm:grid-cols-2"
            >
              <article className="rounded-2xl border border-white/[0.07] bg-[#171716] p-5 sm:p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-[#99978c]">
                      فروشگاه‌های ثبت‌شده
                    </p>
                    <p className="mt-4 text-3xl font-semibold tabular-nums">
                      {tenants.length.toLocaleString("fa-IR")}
                    </p>
                  </div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#d6ad56]/[0.10] text-[#d6ad56]">
                    <StoreIcon />
                  </span>
                </div>
                <p className="mt-4 text-xs text-[#77766e]">
                  تعداد کل فروشگاه‌های ثبت‌شده در سامانه
                </p>
              </article>
              <article className="rounded-2xl border border-white/[0.07] bg-[#171716] p-5 sm:p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-[#99978c]">پایگاه داده</p>
                    <p className="mt-4 text-2xl font-semibold">Turso</p>
                  </div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/[0.08] text-emerald-300">
                    <DatabaseIcon />
                  </span>
                </div>
                <p className="mt-4 text-xs text-[#77766e]">
                  اطلاعات فروشگاه‌ها از پایگاه داده خوانده می‌شود
                </p>
              </article>
            </section>

            <section
              aria-labelledby="central-ai-settings-heading"
              className="mb-8 overflow-hidden rounded-2xl border border-[#d6ad56]/20 bg-[#171716]"
              id="central-ai-settings"
            >
              <details>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5 transition hover:bg-white/[0.02] sm:px-6 [&::-webkit-details-marker]:hidden">
                  <span>
                    <span className="block text-base font-semibold" id="central-ai-settings-heading">
                      تنظیمات هوش مصنوعی پنل مرکزی
                    </span>
                    <span className="mt-1.5 block text-xs text-[#858378]">
                      کلید و مدل‌های سراسری، به‌همراه شخصیت و دستورهای دستیار؛ این بخش را برای خلوت‌ماندن صفحه می‌توان باز و بسته کرد.
                    </span>
                  </span>
                  <span aria-hidden="true" className="shrink-0 rounded-lg border border-white/10 px-3 py-2 text-xs text-[#e2c16d]">
                    باز کردن تنظیمات
                  </span>
                </summary>
                <div className="space-y-7 border-t border-white/[0.07] p-5 sm:p-6">
                  <section aria-labelledby="platform-ai-settings-heading">
                    <div className="mb-3">
                      <h2 className="text-sm font-semibold" id="platform-ai-settings-heading">
                        اتصال و مدل‌های APInex
                      </h2>
                      <p className="mt-1 text-xs text-[#858378]">
                        یک کلید مشترک برای همه فروشگاه‌ها؛ جست‌وجو و انتخاب مدل برای هر کاربرد جداگانه
                      </p>
                    </div>
                    <PlatformAiSettingsForm
                      baseUrl={
                        platformAiProvider.hasKey
                          ? platformAiProvider.baseUrl
                          : "https://api.apinex.bond/v1"
                      }
                      enabled={platformAiProvider.enabled}
                      hasKey={platformAiProvider.hasKey}
                      mediaModel={platformAiProvider.mediaModel}
                      model={
                        platformAiProvider.hasKey
                          ? platformAiProvider.model
                          : APINEX_AUTO_MODEL
                      }
                      codingModel={platformAiProvider.codingModel}
                      backupKeyCount={platformAiProvider.backupKeyCount}
                    />
                  </section>
                  <section aria-labelledby="master-ai-heading">
                    <div className="mb-3">
                      <h2 className="text-sm font-semibold" id="master-ai-heading">
                        شخصیت و وظایف دستیار مستر
                      </h2>
                      <p className="mt-1 text-xs text-[#858378]">
                        دستورهای مستقل دستیار مرکزی؛ دستیار فقط روی فروشگاه انتخاب‌شده کار می‌کند.
                      </p>
                    </div>
                    <MasterAiSettingsForm
                      modelChoices={masterModelChoices}
                      settings={masterAiSettings}
                      testModel={platformAiProvider.hasKey ? platformAiProvider.model : APINEX_AUTO_MODEL}
                    />
                  </section>
                  <section aria-labelledby="platform-ai-providers-heading">
                    <div className="mb-3">
                      <h2 className="text-sm font-semibold" id="platform-ai-providers-heading">
                        کلید سرویس‌دهنده‌های دیگر
                      </h2>
                      <p className="mt-1 text-xs text-[#858378]">
                        کلید Groq، Mistral یا OpenRouter را اینجا تعریف کن. APInex سرویس اصلی
                        می‌ماند و کلیدش در بخش بالا وارد می‌شود؛ فروشگاه‌ها کلید نمی‌گیرند و
                        از همین کلیدهای مرکزی استفاده می‌کنند.
                      </p>
                    </div>
                    <PlatformAiProvidersForm providers={platformProviderRows} />
                  </section>
                  <section aria-labelledby="instagram-reader-heading">
                    <div className="mb-3">
                      <h2 className="text-sm font-semibold" id="instagram-reader-heading">
                        خواندن پیج اینستاگرام
                      </h2>
                      <p className="mt-1 text-xs text-[#858378]">
                        توکن سرویس خواندن پیج؛ برای تحلیل پیج فروشگاه‌ها و ساخت مقاله و سناریوی
                        ریلز از مطالب همان پیج استفاده می‌شود.
                      </p>
                    </div>
                    <InstagramReaderForm hasToken={instagramReaderToken !== null} />
                  </section>
                  <section aria-labelledby="site-screenshot-heading">
                    <div className="mb-3">
                      <h2 className="text-sm font-semibold" id="site-screenshot-heading">
                        دیدن ظاهر سایت (عکس زنده)
                      </h2>
                      <p className="mt-1 text-xs text-[#858378]">
                        با این تنظیم، دستیار مستر می‌تواند از صفحهٔ زندهٔ فروشگاه عکس
                        دسکتاپ و موبایل بگیرد و ظاهر سایت را ببیند.
                      </p>
                    </div>
                    <SiteScreenshotForm
                      accountId={siteScreenshotAccountId ?? ""}
                      hasToken={siteScreenshotToken !== null}
                    />
                  </section>
                </div>
              </details>
            </section>

            <section aria-labelledby="global-banner-heading">
              <h2 className="mb-3 text-base font-semibold" id="global-banner-heading">
                بنر سراسری فروشگاه‌ها
              </h2>
              <GlobalBannerForm bannerText={bannerText} />
            </section>

            <section aria-labelledby="platform-settings-heading">
              <h2 className="mb-3 text-base font-semibold" id="platform-settings-heading">
                برند پلتفرم در فوتر فروشگاه‌ها
              </h2>
              <PlatformSettingsForm
                name={platformSettings.get("platform_name") ?? "SK Team"}
                url={platformSettings.get("platform_url") || "https://skteam.ir"}
              />
            </section>

            <section aria-labelledby="master-assistant-heading" className="mb-8">
              <div className="mb-3">
                <h2 className="text-base font-semibold" id="master-assistant-heading">
                  گفت‌وگو با دستیار پنل مرکزی
                </h2>
                <p className="mt-1 text-xs text-[#858378]">
                  دستیار فقط روی فروشگاه انتخاب‌شده کار می‌کند؛ پیش‌نمایش و تأیید پیش از اعمال تغییر لازم است.
                </p>
              </div>
              <MasterAdminAssistant
                tenants={tenants.map(({ id, name, domain, themeSettings }) => ({ id, name, domain, themeSettings }))}
              />
            </section>

            <section aria-labelledby="master-tools-heading" className="mb-8">
              <div className="mb-3 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold" id="master-tools-heading">ابزارهای من</h2>
                  <p className="mt-1 text-xs text-[#858378]">دسترسی سریع به ابزارهای پرکاربرد پلتفرم</p>
                </div>
                <Link
                  className="rounded-lg border border-[#d6ad56]/30 px-3 py-2 text-xs font-medium text-[#e2c16d] hover:bg-[#d6ad56]/[0.08]"
                  href="/master-admin/tools"
                >
                  مدیریت ابزارها
                </Link>
              </div>
              {tools.length ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {tools.map((tool) => (
                    <a
                      className="group flex items-center gap-4 rounded-2xl border border-white/[0.07] bg-[#171716] p-5 transition hover:border-[#d6ad56]/30 hover:bg-[#1c1c1a]"
                      href={tool.url}
                      key={tool.id}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#d6ad56]/[0.09] text-2xl">{tool.icon}</span>
                      <span className="min-w-0">
                        <span className="block font-medium text-[#e8e5dc]">{tool.name}</span>
                        <span className="mt-1 block truncate text-xs text-[#858378]" dir="ltr">{tool.url}</span>
                      </span>
                    </a>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-white/[0.07] bg-[#171716] p-5 text-sm text-[#858378]">
                  هنوز ابزاری اضافه نشده است.
                </p>
              )}
            </section>

            <section
              className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#171716]"
              id="tenants"
            >
              <div className="flex flex-col justify-between gap-4 border-b border-white/[0.07] px-5 py-5 sm:flex-row sm:items-center sm:px-6">
                <div>
                  <h2 className="text-base font-semibold">فروشگاه‌ها</h2>
                  <p className="mt-1.5 text-xs text-[#858378]">
                    فهرست فروشگاه‌های ثبت‌شده در سامانه
                  </p>
                </div>
                <span className="w-fit rounded-lg border border-white/[0.08] bg-white/[0.025] px-3 py-1.5 text-xs text-[#aaa79b]">
                  {tenants.length.toLocaleString("fa-IR")} فروشگاه
                </span>
              </div>

              {tenants.length > 0 ? (
                <>
                <div className="space-y-3 p-4 md:hidden">
                  {tenants.map((tenant) => (
                    <article className="min-w-0 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4" key={tenant.id}>
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#d6ad56]/10 font-semibold text-[#d6ad56]">{tenant.name.slice(0, 1)}</span>
                        <div className="min-w-0">
                          <h3 className="truncate font-medium">{tenant.name}</h3>
                          <p className="mt-1 truncate text-[11px] text-[#858378]" dir="ltr">{tenant.ownerEmail}</p>
                        </div>
                      </div>
                      <dl className="mt-4 grid gap-2 text-xs">
                        <div className="flex min-w-0 items-start justify-between gap-3"><dt className="shrink-0 text-[#858378]">دامنه</dt><dd className="min-w-0 break-all text-left" dir="ltr">{tenant.domain || "—"}</dd></div>
                        <div className="flex justify-between gap-3"><dt className="text-[#858378]">تاریخ ثبت</dt><dd>{formatDate(tenant.createdAt)}</dd></div>
                        <div className="flex justify-between gap-3"><dt className="text-[#858378]">وضعیت</dt><dd>{tenant.status === "active" ? "فعال" : tenant.status === "trial" ? "آزمایشی" : "تعلیق‌شده"}</dd></div>
                      </dl>
                      <div className="mt-4 grid grid-cols-2 gap-2">
                        <a
                            className="rounded-lg border border-[#d6ad56]/30 px-2 py-2.5 text-center text-xs text-[#e2c16d]"
                            href={getTenantSiteUrl({
                              id: tenant.id,
                              domain: tenant.domain,
                              defaultTenantId: DEFAULT_TENANT_ID,
                              defaultStoreSlug: DEFAULT_STORE_SLUG,
                            })}
                            rel="noopener noreferrer"
                            target="_blank"
                          >
                            مشاهده سایت
                        </a>
                        <EditTenantDialog categories={businessCategories} tenant={tenant} />
                        <form action={impersonateTenant} className="col-span-2">
                          <input name="tenant_id" type="hidden" value={tenant.id} />
                          <button className="w-full rounded-lg border border-emerald-400/20 px-3 py-2.5 text-xs text-emerald-200" type="submit">ورود به پنل فروشگاه</button>
                        </form>
                      </div>
                    </article>
                  ))}
                </div>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full min-w-[640px] text-right text-sm">
                    <thead className="bg-white/[0.02] text-xs text-[#858378]">
                      <tr>
                        <th className="px-6 py-4 font-medium">نام فروشگاه</th>
                        <th className="px-6 py-4 font-medium">دامنه</th>
                        <th className="px-6 py-4 font-medium">تاریخ ثبت</th>
                        <th className="px-6 py-4 font-medium">وضعیت</th>
                        <th className="px-6 py-4 font-medium">شناسه</th>
                        <th className="px-6 py-4 font-medium">سایت</th>
                        <th className="px-6 py-4 font-medium">تنظیمات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.055]">
                      {tenants.map((tenant) => (
                        <tr
                          className="transition hover:bg-white/[0.018]"
                          key={tenant.id}
                        >
                          <td className="px-6 py-4">
                            <span className="flex items-center gap-3">
                              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#d6ad56]/15 bg-[#d6ad56]/[0.07] text-sm font-semibold text-[#d6ad56]">
                                {tenant.name.slice(0, 1)}
                              </span>
                              <span className="font-medium text-[#e8e5dc]">
                                {tenant.name}
                                <span className="mt-1 block text-[11px] text-[#858378]" dir="ltr">
                                  {tenant.ownerEmail}
                                </span>
                              </span>
                            </span>
                          </td>
                          <td
                            className="px-6 py-4 text-left text-xs text-[#aaa79b]"
                            dir="ltr"
                          >
                            {tenant.domain || "—"}
                          </td>
                          <td className="px-6 py-4 text-xs text-[#aaa79b]">
                            {formatDate(tenant.createdAt)}
                          </td>
                          <td className="px-6 py-4 text-xs text-[#aaa79b]">
                            {tenant.status === "active" ? "فعال" : tenant.status === "trial" ? "آزمایشی" : "تعلیق‌شده"}
                          </td>
                          <td
                            className="px-6 py-4 font-mono text-[11px] text-[#77766e]"
                            dir="ltr"
                            title={tenant.id}
                          >
                            {tenant.id.slice(0, 8)}
                          </td>
                          <td className="px-6 py-4">
                            <a
                                className="inline-flex whitespace-nowrap rounded-lg border border-[#d6ad56]/30 px-3 py-2 text-xs font-medium text-[#e2c16d] transition hover:bg-[#d6ad56]/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e2bf70]"
                                href={getTenantSiteUrl({
                                  id: tenant.id,
                                  domain: tenant.domain,
                                  defaultTenantId: DEFAULT_TENANT_ID,
                                  defaultStoreSlug: DEFAULT_STORE_SLUG,
                                })}
                                rel="noopener noreferrer"
                                target="_blank"
                              >
                                مشاهده سایت
                            </a>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <EditTenantDialog categories={businessCategories} tenant={tenant} />
                              <form action={impersonateTenant}>
                                <input name="tenant_id" type="hidden" value={tenant.id} />
                                <button
                                  className="whitespace-nowrap rounded-lg border border-emerald-400/20 px-3 py-2 text-xs text-emerald-200 transition hover:bg-emerald-400/[0.08]"
                                  type="submit"
                                >
                                  ورود به پنل فروشگاه
                                </button>
                              </form>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                </>
              ) : (
                <div className="flex flex-col items-center px-6 py-16 text-center">
                  <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d6ad56]/15 bg-[#d6ad56]/[0.07] text-[#d6ad56]">
                    <StoreIcon />
                  </span>
                  <h3 className="text-sm font-semibold text-[#e8e5dc]">
                    هنوز فروشگاهی ثبت نشده است
                  </h3>
                  <p className="mt-2 max-w-sm text-xs leading-6 text-[#858378]">
                    اولین فروشگاه را اضافه کنید تا مدیریت آن را از این پنل آغاز
                    کنید.
                  </p>
                  <div className="mt-5">
                    <AddTenantDialog categories={businessCategories} />
                  </div>
                </div>
              )}
            </section>

            <footer className="mt-8 flex flex-col gap-2 text-[11px] text-[#68675e] sm:flex-row sm:items-center sm:justify-between">
              <span>SK Team Platform · پنل مدیریت مادر</span>
              <span>سامانه مدیریت فروشگاه‌ها</span>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}

function parsePhoneNumbers(value: unknown): string[] {
  const parsed: unknown = JSON.parse(typeof value === "string" ? value : "[]");
  if (!Array.isArray(parsed) || !parsed.every((phone) => typeof phone === "string")) {
    throw new Error("شماره‌های تماس ذخیره‌شده معتبر نیستند.");
  }
  return parsed;
}

function parseKycData(value: unknown): Record<string, string> {
  let parsed: unknown;
  try {
    parsed = typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    throw new Error("اطلاعات احراز هویت ذخیره‌شده معتبر نیست.");
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    !Object.values(parsed).every((item) => typeof item === "string")
  ) {
    throw new Error("اطلاعات احراز هویت ذخیره‌شده معتبر نیست.");
  }
  return parsed as Record<string, string>;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
  }).format(new Date(`${value.replace(" ", "T")}Z`));
}

function parseCurrencies(value: unknown): string[] {
  try {
    const parsed = JSON.parse(typeof value === "string" ? value : "[]");
    return Array.isArray(parsed) && parsed.every((item) => typeof item === "string")
      ? parsed
      : ["USD", "XAU", "18K", "BUBBLE"];
  } catch {
    return ["USD", "XAU", "18K", "BUBBLE"];
  }
}

function DashboardIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-5 w-5"
    >
      <rect
        x="2.5"
        y="2.5"
        width="6"
        height="6"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="11.5"
        y="2.5"
        width="6"
        height="6"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="2.5"
        y="11.5"
        width="6"
        height="6"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
      <rect
        x="11.5"
        y="11.5"
        width="6"
        height="6"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

function StoreIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-5 w-5"
    >
      <path
        d="M3 8v9h14V8M2 5l1-3h14l1 3a3 3 0 0 1-5 2 3 3 0 0 1-6 0 3 3 0 0 1-5-2Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.4"
      />
      <path
        d="M8 17v-5h4v5"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.4"
      />
    </svg>
  );
}

function DatabaseIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-5 w-5"
    >
      <ellipse cx="10" cy="4" rx="6.5" ry="2.5" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M3.5 4v6c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5V4m-13 6v6c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-6"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-5 w-5"
    >
      <path
        d="M10 2.5 16 5v4.6c0 3.7-2.6 6.5-6 7.9-3.4-1.4-6-4.2-6-7.9V5l6-2.5Z"
        stroke="currentColor"
        strokeLinejoin="round"
        strokeWidth="1.4"
      />
      <path
        d="m7.5 9.8 1.7 1.7 3.5-3.7"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.4"
      />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-5 w-5"
    >
      <path
        d="M8 3H4.5A1.5 1.5 0 0 0 3 4.5v11A1.5 1.5 0 0 0 4.5 17H8m3-4 3-3-3-3m3 3H7"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}
