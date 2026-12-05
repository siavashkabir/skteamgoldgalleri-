import { Suspense } from "react";
import { db } from "@/lib/db";
import { getSuperAdminContext } from "@/lib/admin-context";
import {
  DEFAULT_STORE_SLUG,
  DEFAULT_TENANT_ID,
} from "@/lib/storefront-types";
import AddTenantDialog from "./add-tenant-dialog";
import EditTenantDialog from "./edit-tenant-dialog";
import { StatsGrid } from "./stats-grid";
import { ToolsGrid } from "./tools-grid";
import { TenantsTable } from "./tenants-table";
import PlatformSettingsForm from "./platform-settings-form";
import GlobalBannerForm from "./global-banner-form";
import ThemeAssistantPanel from "./theme-assistant-panel";
import AiSettingsPanel from "./ai-settings-panel";
import { impersonateTenant, signOut } from "./actions";
import Link from "next/link";
import { parseThemeSettings, type ThemeSettings } from "@/lib/theme-settings";
import { parseTenantModules, type TenantModule } from "@/lib/tenant-modules";
import {
  parseTenantAiProviders,
  type TenantAiProvider,
} from "@/lib/tenant-ai";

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
  aiPersonaMode: "site" | "secretary" | "general";
  aiAllowedTopics: string;
  aiCustomPrompt: string;
  status: "active" | "trial" | "suspended";
  expiryDate: string;
  aiProviders: TenantAiProvider[];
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
  const { email: accountEmail } = await getSuperAdminContext();

  const [result, platformResult, masterSettingsResult, toolsResult, aiProvidersResult] = await Promise.all([
    db.execute(`SELECT id, name, domain, owner_email, template_id, created_at, description, logo_url, hero_title,
                       hero_subtitle, phone_numbers, address_text, location_url,
                       instagram_url, telegram_url, whatsapp_url, toman_rate,
                       theme_settings, status, expiry_date, business_type,
                       enabled_modules, kyc_data,
                       ai_persona_mode, ai_allowed_topics, ai_custom_prompt
                FROM tenants ORDER BY created_at DESC`),
    db.execute("SELECT key, value FROM platform_settings"),
    db.execute("SELECT banner_text FROM master_settings WHERE id = 'global' LIMIT 1"),
    db.execute('SELECT id, name, url, icon FROM master_tools ORDER BY "order", name'),
    db.execute(`SELECT tenant_id, provider, enabled,
                      api_key_encrypted IS NOT NULL AS has_key, model, priority
                FROM ai_providers ORDER BY priority`),
  ]);
  const platformSettings = new Map(
    platformResult.rows.map((row) => [String(row.key), String(row.value)]),
  );
  const aiProvidersByTenant = new Map<string, TenantAiProvider[]>();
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
    aiPersonaMode: row.ai_persona_mode === "secretary" || row.ai_persona_mode === "general" ? row.ai_persona_mode : "site",
    aiAllowedTopics: row.ai_allowed_topics == null ? "" : String(row.ai_allowed_topics),
    aiCustomPrompt: row.ai_custom_prompt == null ? "" : String(row.ai_custom_prompt),
    status: row.status === "trial" || row.status === "suspended" ? row.status : "active",
    expiryDate: row.expiry_date === null ? "" : String(row.expiry_date),
    aiProviders: parseTenantAiProviders(aiProvidersByTenant.get(String(row.id))),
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
            <Link
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-[#9c9a90] transition hover:bg-white/[0.04] hover:text-[#f5f2e9]"
              href="/master-admin/ai-sections"
            >
              ✦
              هوش مصنوعی بخش‌ها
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
              <AddTenantDialog />
            </section>

            <StatsGrid cards={[{
  title: "فروشگاه‌های ثبت‌شده",
  value: tenants.length,
  subtitle: "تعداد کل فروشگاه‌های ثبت‌شده در سامانه"
}]}/>

            <section aria-labelledby="global-banner-heading">
              <h2 className="mb-3 text-base font-semibold" id="global-banner-heading">
                بنر سراسری فروشگاه‌ها
              </h2>
              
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

            <div className="mb-8">
              <ThemeAssistantPanel
                tenants={tenants.map((tenant) => ({
                  id: tenant.id,
                  name: tenant.name,
                  theme: tenant.themeSettings,
                  aiPersonaMode: tenant.aiPersonaMode,
                  aiAllowedTopics: tenant.aiAllowedTopics,
                  aiCustomPrompt: tenant.aiCustomPrompt,
                }))}
              />
              <AiSettingsPanel tenants={tenants.map((t) => ({ id: t.id, name: t.name, theme: t.themeSettings, aiPersonaMode: t.aiPersonaMode, aiAllowedTopics: t.aiAllowedTopics, aiCustomPrompt: t.aiCustomPrompt }))} />
            </div>

            <ToolsGrid tools={tools} onToolSelect={() => {}} />

            <TenantsTable tenants={tenants} />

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
