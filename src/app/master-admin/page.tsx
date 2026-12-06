import { Suspense } from "react";
import { db } from "@/lib/db";
import { getSuperAdminContext } from "@/lib/admin-context";
import { DEFAULT_STORE_SLUG, DEFAULT_TENANT_ID } from "@/lib/storefront-types";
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
import { DashboardIcon, LogoutIcon, ShieldIcon, StoreIcon } from "./master-icons";
import { parseThemeSettings, type ThemeSettings } from "@/lib/theme-settings";
import { parseTenantModules, type TenantModule } from "@/lib/tenant-modules";
import { parseTenantAiProviders, type TenantAiProvider } from "@/lib/tenant-ai";
import {
  DEFAULT_AI_PERSONA,
  getPersonasForTenants,
  getProvidersForTenants,
} from "@/lib/ai-store";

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

type MasterTool = { id: string; name: string; url: string; icon: string };

export default function MasterAdminPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#10100f]" />}>
      <MasterAdminContent />
    </Suspense>
  );
}

async function MasterAdminContent() {
  const { email: accountEmail } = await getSuperAdminContext();

  const [result, platformResult, masterSettingsResult, toolsResult] = await Promise.all([
    db.execute(`SELECT id, name, domain, owner_email, template_id, created_at, description, logo_url, hero_title,
                       hero_subtitle, phone_numbers, address_text, location_url,
                       instagram_url, telegram_url, whatsapp_url, toman_rate,
                       theme_settings, status, expiry_date, business_type,
                       enabled_modules, kyc_data
                FROM tenants ORDER BY created_at DESC`),
    db.execute("SELECT key, value FROM platform_settings"),
    db.execute("SELECT banner_text FROM master_settings WHERE id = 'global' LIMIT 1"),
    db.execute('SELECT id, name, url, icon FROM master_tools ORDER BY "order", name'),
  ]);
  const platformSettings = new Map(
    platformResult.rows.map((row) => [String(row.key), String(row.value)]),
  );
  const tenantIds = result.rows.map((row) => String(row.id));
  const [aiProvidersByTenant, aiPersonasByTenant] = await Promise.all([
    getProvidersForTenants(tenantIds),
    getPersonasForTenants(tenantIds),
  ]);
  const personaFor = (tenantId: string) =>
    aiPersonasByTenant.get(tenantId) ?? DEFAULT_AI_PERSONA;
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
    aiPersonaMode: personaFor(String(row.id)).mode,
    aiAllowedTopics: personaFor(String(row.id)).allowedTopics,
    aiCustomPrompt: personaFor(String(row.id)).customPrompt,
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
  void bannerText;
  void EditTenantDialog;
  void impersonateTenant;
  void DEFAULT_STORE_SLUG;
  void DEFAULT_TENANT_ID;

  return (
    <div className="min-h-screen bg-[#10100f] text-[#f5f2e9]">
      <div className="flex min-h-screen">
        <aside className="ai-scroll sticky top-0 hidden h-screen w-[260px] shrink-0 flex-col overflow-y-auto border-l border-white/[0.07] bg-[#151514] px-5 py-7 lg:flex">
          <Link className="mb-10 flex items-center gap-3 px-2" href="/master-admin">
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
            هوش مصنوعی
          </p>
          <nav aria-label="منوی هوش مصنوعی" className="space-y-1">
            <Link
              className="flex items-center gap-3 rounded-xl bg-[#d6ad56]/[0.10] px-3 py-3 text-sm font-medium text-[#e2c16d]"
              href="/master-admin/ai-studio"
            >
              ✧
              استودیو هوش مصنوعی
            </Link>
            <Link
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-[#9c9a90] transition hover:bg-white/[0.04] hover:text-[#f5f2e9]"
              href="/master-admin/ai-sections"
            >
              ✦
              هوش مصنوعی بخش‌ها
            </Link>
          </nav>

          <p className="mb-3 mt-6 px-3 text-[10px] font-semibold tracking-[0.16em] text-[#77766e]">
            فضای مدیریت
          </p>
          <nav aria-label="منوی اصلی" className="space-y-1">
            <a
              className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-[#9c9a90] transition hover:bg-white/[0.04] hover:text-[#f5f2e9]"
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
          </nav>

          <div className="mt-6 rounded-2xl border border-[#d6ad56]/10 bg-[#d6ad56]/[0.04] p-4">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[#d6ad56]/10 text-[#d6ad56]">
              <ShieldIcon />
            </div>
            <p className="text-xs font-medium text-[#e8dfc7]">فضای مدیریت مرکزی</p>
            <p className="mt-1.5 text-[11px] leading-5 text-[#898578]">
              همه فروشگاه‌ها را از یک پنل بررسی کنید.
            </p>
          </div>

          <form action={signOut} className="mt-4">
            <button className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm text-[#9c9a90] transition hover:bg-white/[0.04] hover:text-[#f5f2e9]">
              <LogoutIcon />
              خروج از حساب
            </button>
          </form>
        </aside>

        <main className="min-w-0 flex-1 overflow-x-hidden" id="overview">
          <header className="flex min-h-[76px] items-center justify-between border-b border-white/[0.07] px-5 sm:px-8 lg:px-10">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e2c16d]/25 bg-[#d6ad56]/10 text-lg font-semibold text-[#e2c16d] lg:hidden">
                ت
              </span>
              <div>
                <p className="text-sm font-semibold text-[#e9e5db]">پنل مدیریت</p>
                <p className="mt-1 text-[11px] text-[#77766e]">مدیریت یکپارچه فروشگاه‌ها</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="hidden text-left text-xs text-[#9c9a90] sm:block">{accountEmail}</span>
              <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[#d6ad56]/25 bg-[#d6ad56]/10 text-sm font-semibold text-[#e2c16d]">
                {accountEmail.slice(0, 1).toLocaleUpperCase("fa-IR")}
              </span>
              <form action={signOut} className="lg:hidden">
                <button aria-label="خروج از حساب" className="rounded-lg p-2 text-[#969387] transition hover:bg-white/[0.05] hover:text-white">
                  <LogoutIcon />
                </button>
              </form>
            </div>
          </header>

          <div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
            <section className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="mb-2.5 text-xs font-medium text-[#d6ad56]">
                  {new Intl.DateTimeFormat("fa-IR", { dateStyle: "full" }).format(new Date())}
                </p>
                <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">نمای کلی</h1>
                <p className="mt-2 text-sm text-[#929085]">
                  وضعیت فروشگاه‌های متصل به پنل خود را بررسی کنید.
                </p>
              </div>
              <AddTenantDialog />
            </section>

            <StatsGrid
              cards={[
                {
                  title: "فروشگاه‌های ثبت‌شده",
                  value: tenants.length,
                  subtitle: "تعداد کل فروشگاه‌های ثبت‌شده در سامانه",
                },
              ]}
            />

            <section aria-labelledby="global-banner-heading">
              <h2 className="mb-3 text-base font-semibold" id="global-banner-heading">
                بنر سراسری فروشگاه‌ها
              </h2>
              <GlobalBannerForm initialText={bannerText} />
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
              <AiSettingsPanel
                tenants={tenants.map((t) => ({
                  id: t.id,
                  name: t.name,
                  theme: t.themeSettings,
                  aiPersonaMode: t.aiPersonaMode,
                  aiAllowedTopics: t.aiAllowedTopics,
                  aiCustomPrompt: t.aiCustomPrompt,
                }))}
              />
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
