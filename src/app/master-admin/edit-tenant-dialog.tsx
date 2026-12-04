"use client";

import { useActionState, useState } from "react";
import type { BusinessCategoryOption } from "@/lib/business-categories";
import { enabledMasterTabs, type TenantModule } from "@/lib/tenant-modules";
import type { ThemeSettings } from "@/lib/theme-settings";
import type { TenantAiConfig, TenantAiProvider } from "@/lib/tenant-ai";
import { uploadImageDirect } from "@/lib/upload-client";
import { updateTenant, type TenantActionState } from "./actions";
import AiProviderFields from "./ai-provider-fields";
import BusinessModulesFields from "./business-modules-fields";
import TenantFormTabs from "./tenant-form-tabs";
import ThemeSettingsFields from "./theme-settings-fields";
import { useHistoryDialog } from "./use-history-dialog";
import MasterAdminAssistant from "./master-admin-assistant";

type Props = {
  categories: BusinessCategoryOption[];
  tenant: {
    id: string;
    name: string;
    domain: string | null;
    ownerEmail: string;
    templateId: "luxury" | "minimal" | "classic" | "medical" | "tourism" | "corporate";
    businessType: string;
    enabledModules: TenantModule[];
    kycData: Record<string, string>;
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
};

const initialState: TenantActionState = {};

export default function EditTenantDialog({ tenant, categories }: Props) {
  const { isOpen, open, close } = useHistoryDialog(`edit-tenant-${tenant.id}`);
  const [state, formAction, pending] = useActionState(updateTenant, initialState);
  const [logoProgress, setLogoProgress] = useState(0);
  const [directLogoUrl, setDirectLogoUrl] = useState("");
  const [templateId, setTemplateId] = useState(tenant.templateId);
  const [enabledModules, setEnabledModules] = useState(tenant.enabledModules);
  const domain = tenant.domain?.replace(/^https?:\/\//i, "").replace(/\/$/, "") ?? "";

  return (
    <>
      <button className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#d6ad56] transition hover:bg-white/[0.04]" onClick={open} type="button">
        ویرایش و تنظیم دامنه
      </button>
      {isOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/70 p-4 backdrop-blur-sm">
          <section
            aria-labelledby={`edit-tenant-${tenant.id}`}
            aria-modal="true"
            className="flex max-h-[calc(100dvh-2rem)] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#191918] shadow-2xl"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-6 py-5 sm:px-8">
              <div>
                <p className="mb-1 text-xs font-medium text-[#d6ad56]">مدیریت فروشگاه</p>
                <h2 className="text-xl font-semibold" id={`edit-tenant-${tenant.id}`}>ویرایش {tenant.name}</h2>
              </div>
              <button aria-label="بستن پنجره" className="rounded-lg p-2 text-xl text-[#969387] hover:bg-white/[0.06]" onClick={close} type="button">×</button>
            </div>

            <form action={formAction} className="flex min-h-0 flex-1 flex-col" encType="multipart/form-data">
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6 sm:px-8">
                <input name="id" type="hidden" value={tenant.id} />
                <TenantFormTabs
                  enabledTabs={enabledMasterTabs(enabledModules)}
                >
                  {{
                    basic: (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
                          نام فروشگاه
                          <input className={inputClass} defaultValue={tenant.name} maxLength={120} name="name" required />
                        </label>
                        <label className="block text-sm text-[#c5c1b6]">
                          ایمیل مالک پنل فروشگاه
                          <input className={inputClass} defaultValue={tenant.ownerEmail} dir="ltr" name="owner_email" required type="email" />
                        </label>
                        <label className="block text-sm text-[#c5c1b6]">
                          دامنه اختصاصی
                          <input className={inputClass} defaultValue={domain} dir="ltr" maxLength={253} name="domain" placeholder="example.com" />
                        </label>
                        <label className="block text-sm text-[#c5c1b6]">
                          قالب فروشگاه
                          <select className={inputClass} name="template_id" onChange={(event) => setTemplateId(event.target.value as typeof templateId)} value={templateId}>
                            <option value="luxury">لوکس</option>
                            <option value="minimal">مینیمال</option>
                            <option value="classic">کلاسیک</option>
                            <option value="medical">پزشکی</option>
                            <option value="tourism">گردشگری</option>
                            <option value="corporate">شرکتی</option>
                          </select>
                        </label>
                        <label className="block text-sm text-[#c5c1b6]">
                          وضعیت اشتراک
                          <select className={inputClass} defaultValue={tenant.status} name="status">
                            <option value="active">فعال</option>
                            <option value="trial">آزمایشی</option>
                            <option value="suspended">تعلیق‌شده</option>
                          </select>
                        </label>
                        <label className="block text-sm text-[#c5c1b6]">
                          تاریخ پایان اشتراک
                          <input className={inputClass} defaultValue={tenant.expiryDate} name="expiry_date" type="date" />
                        </label>
                        <DomainHelp domain={domain} />
                      </div>
                    ),
                    branding: (
                      <div className="space-y-5">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <label className="block text-sm text-[#c5c1b6]">
                            لوگو (URL)
                            <input className={inputClass} defaultValue={tenant.logoUrl} name="logo_url" type="url" />
                          </label>
                          <label className="block text-sm text-[#c5c1b6]">
                            بارگذاری لوگو
                            <input
                              accept="image/jpeg,image/png,image/webp,image/avif"
                              className={`${inputClass} h-auto py-2`}
                              name="logo_file"
                              onChange={async (event) => {
                                const file = event.target.files?.[0];
                                if (!file) return;
                                setLogoProgress(1);
                                const result = await uploadImageDirect(file, "products", setLogoProgress);
                                if (result.url) setDirectLogoUrl(result.url);
                              }}
                              type="file"
                            />
                            <input name="logo_url_direct" type="hidden" value={directLogoUrl} />
                            {logoProgress > 0 ? <UploadProgress value={logoProgress} /> : null}
                          </label>
                          <label className="block text-sm text-[#c5c1b6]">
                            عنوان ویترین
                            <input className={inputClass} defaultValue={tenant.heroTitle} maxLength={200} name="hero_title" />
                          </label>
                          <label className="block text-sm text-[#c5c1b6]">
                            زیرعنوان ویترین
                            <input className={inputClass} defaultValue={tenant.heroSubtitle} maxLength={1000} name="hero_subtitle" />
                          </label>
                          <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
                            توضیحات فروشگاه
                            <textarea className={`${inputClass} min-h-24 py-3`} defaultValue={tenant.description} maxLength={5000} name="description" rows={3} />
                          </label>
                        </div>
                        <ThemeSettingsFields
                          defaultValue={tenant.themeSettings}
                          defaultCurrencies={tenant.enabledCurrencies}
                          defaultMarketOverrides={tenant.marketOverrides}
                          displaySettings={{
                            showHeaderWidget: tenant.showHeaderWidget,
                            showChart: tenant.showChart,
                            chartType: tenant.chartType,
                            chartColor: tenant.chartColor,
                          }}
                          key={`${templateId}-${enabledModules.includes("gold_prices")}`}
                          showMarketSettings
                          showGoldSettings={enabledModules.includes("gold_prices")}
                          templateId={templateId}
                        />
                      </div>
                    ),
                    modules: (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <BusinessModulesFields
                          categories={categories}
                          initialModules={tenant.enabledModules}
                          initialTomanRate={tenant.tomanRate}
                          initialType={tenant.businessType}
                          inputClass={inputClass}
                          onModulesChange={setEnabledModules}
                        />
                      </div>
                    ),
                    ai: (
                      <AiProviderFields
                        config={tenant.aiConfig}
                        defaultValue={tenant.aiProviders}
                        tenantId={tenant.id}
                      />
                    ),
                    identity: (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <fieldset className="rounded-xl border border-white/[0.08] p-4 sm:col-span-2">
                          <legend className="px-2 text-sm font-medium text-[#e5e0d4]">اطلاعات احراز هویت</legend>
                          <div className="grid gap-4 sm:grid-cols-2">
                            <input className={inputClass} defaultValue={tenant.kycData.full_name} maxLength={120} name="kyc_full_name" placeholder="نام و نام خانوادگی" />
                            <input className={inputClass} defaultValue={tenant.kycData.national_id} maxLength={30} name="kyc_national_id" placeholder="کد ملی / شناسه ملی" />
                            <input className={inputClass} defaultValue={tenant.kycData.phone} maxLength={40} name="kyc_phone" placeholder="شماره تماس" />
                            <input className={inputClass} defaultValue={tenant.kycData.address} maxLength={1000} name="kyc_address" placeholder="نشانی کسب‌وکار" />
                          </div>
                        </fieldset>
                        <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
                          شماره‌های تماس (هر شماره در یک خط)
                          <textarea className={`${inputClass} min-h-24 py-3`} defaultValue={tenant.phoneNumbers} maxLength={500} name="phone_numbers" rows={3} />
                        </label>
                        <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
                          نشانی فروشگاه
                          <textarea className={`${inputClass} min-h-20 py-3`} defaultValue={tenant.addressText} maxLength={1000} name="address_text" rows={2} />
                        </label>
                        <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
                          لینک موقعیت مکانی نقشه
                          <input className={inputClass} defaultValue={tenant.locationUrl} name="location_url" type="url" />
                        </label>
                        <label className="block text-sm text-[#c5c1b6]">
                          اینستاگرام
                          <input className={inputClass} defaultValue={tenant.instagramUrl} name="instagram_url" type="url" />
                        </label>
                        <label className="block text-sm text-[#c5c1b6]">
                          تلگرام
                          <input className={inputClass} defaultValue={tenant.telegramUrl} name="telegram_url" type="url" />
                        </label>
                        <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
                          واتساپ
                          <input className={inputClass} defaultValue={tenant.whatsappUrl} name="whatsapp_url" type="url" />
                        </label>
                      </div>
                    ),
                  }}
                </TenantFormTabs>

                <div className="mt-6 border-t border-white/[0.07] pt-6">
                  <MasterAdminAssistant
                    compact
                    lockedTenant
                    tenantId={tenant.id}
                    tenantName={tenant.name}
                    baseTheme={tenant.themeSettings}
                  />
                </div>

                {state.error ? <p className="mt-5 rounded-xl border border-red-400/20 bg-red-400/[0.07] px-4 py-3 text-sm text-red-200" role="alert">{state.error}</p> : null}
                {state.success ? <p className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] px-4 py-3 text-sm text-emerald-200" role="status">{state.success}</p> : null}
              </div>
              <div className="flex gap-3 border-t border-white/[0.07] px-6 py-4 sm:px-8">
                <button className="h-11 flex-1 rounded-xl bg-[#d6ad56] px-4 text-sm font-semibold text-[#211a0d] hover:bg-[#e2bf70] disabled:opacity-60" disabled={pending} type="submit">
                  {pending ? "در حال ذخیره..." : "ذخیره اطلاعات"}
                </button>
                <button className="h-11 rounded-xl border border-white/10 px-5 text-sm text-[#c7c3b9] hover:bg-white/[0.05]" onClick={close} type="button">بستن</button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </>
  );
}

function DomainHelp({ domain }: { domain: string }) {
  return (
    <section className="rounded-xl border border-[#d6ad56]/20 bg-[#d6ad56]/[0.04] p-4 sm:col-span-2">
      <h3 className="font-semibold text-[#e2c16d]">تنظیم دامنه</h3>
      <div className="mt-3 grid gap-3 rounded-lg border border-white/[0.08] bg-white/[0.02] p-3 text-xs sm:grid-cols-2" dir="ltr">
        <div><span className="text-[#858378]">Type</span><p className="mt-1">CNAME</p></div>
        <div className="min-w-0"><span className="text-[#858378]">Name / Host</span><p className="mt-1 break-all">{domain || "shop.example.com"}</p></div>
      </div>
      <ol className="mt-3 list-decimal space-y-1 pr-5 text-xs leading-5 text-[#aaa79b]">
        <li>در تنظیمات Cloudflare Custom Domains، دامنه را به Worker پلتفرم متصل کنید.</li>
        <li>برای دامنه ریشه، در صورت نیاز از CNAME flattening کلادفلر استفاده کنید.</li>
        <li>پس از انتشار DNS، دامنه را در فیلد بالا ذخیره کنید.</li>
      </ol>
    </section>
  );
}

function UploadProgress({ value }: { value: number }) {
  return <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-[#d6ad56]" style={{ width: `${value}%` }} /></div>;
}

const inputClass =
  "mt-2 h-11 w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 text-sm text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60";
