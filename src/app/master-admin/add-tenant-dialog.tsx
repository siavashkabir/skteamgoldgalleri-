"use client";

import { useActionState, useState } from "react";
import { uploadImageDirect } from "@/lib/upload-client";
import type { BusinessCategoryOption } from "@/lib/business-categories";
import { createTenant, type TenantActionState } from "./actions";
import AiProviderFields from "./ai-provider-fields";
import BusinessModulesFields from "./business-modules-fields";
import TenantFormTabs from "./tenant-form-tabs";
import ThemeSettingsFields from "./theme-settings-fields";
import { useHistoryDialog } from "./use-history-dialog";
import type { TenantModule } from "@/lib/tenant-modules";
import { enabledMasterTabs } from "@/lib/tenant-modules";

const initialState: TenantActionState = {};

export default function AddTenantDialog({
  categories,
}: {
  categories: BusinessCategoryOption[];
}) {
  const { isOpen, open, close } = useHistoryDialog("add-tenant");
  const [state, formAction, pending] = useActionState(createTenant, initialState);
  const [logoProgress, setLogoProgress] = useState(0);
  const [directLogoUrl, setDirectLogoUrl] = useState("");
  const [templateId, setTemplateId] = useState<
    "luxury" | "minimal" | "classic" | "medical" | "tourism" | "corporate"
  >("luxury");
  const [enabledModules, setEnabledModules] = useState<TenantModule[]>([
    "ecommerce",
    "gallery",
  ]);

  return (
    <>
      <button
        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#d6ad56] px-4 text-sm font-semibold text-[#211a0d] shadow-[0_6px_20px_rgba(214,173,86,0.12)] transition hover:bg-[#e2bf70]"
        onClick={open}
        type="button"
      >
        <PlusIcon />
        افزودن فروشگاه جدید
      </button>

      {isOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <section
            aria-labelledby="add-tenant-title"
            aria-modal="true"
            className="flex max-h-[calc(100dvh-2rem)] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#191918] shadow-2xl"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-6 py-5 sm:px-8">
              <div>
                <p className="mb-1 text-xs font-medium text-[#d6ad56]">مدیریت فروشگاه‌ها</p>
                <h2 className="text-xl font-semibold text-[#f5f2e9]" id="add-tenant-title">
                  افزودن فروشگاه جدید
                </h2>
              </div>
              <button aria-label="بستن پنجره" className="rounded-lg p-2 text-[#969387] hover:bg-white/[0.06] hover:text-white" onClick={close} type="button">
                <CloseIcon />
              </button>
            </div>

            <form action={formAction} className="flex min-h-0 flex-1 flex-col" encType="multipart/form-data">
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-6 sm:px-8">
                <TenantFormTabs
                  enabledTabs={enabledMasterTabs(enabledModules)}
                >
                  {{
                    basic: (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
                          نام فروشگاه
                          <input autoFocus className={inputClass} maxLength={120} name="name" placeholder="گالری طلای امیر" required />
                        </label>
                        <label className="block text-sm text-[#c5c1b6]">
                          ایمیل مالک پنل فروشگاه
                          <input autoComplete="email" className={inputClass} dir="ltr" name="owner_email" required type="email" />
                        </label>
                        <label className="block text-sm text-[#c5c1b6]">
                          دامنه (اختیاری)
                          <input className={inputClass} dir="ltr" maxLength={253} name="domain" placeholder="shop.example.com" />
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
                          <select className={inputClass} defaultValue="active" name="status">
                            <option value="active">فعال</option>
                            <option value="trial">آزمایشی</option>
                            <option value="suspended">تعلیق‌شده</option>
                          </select>
                        </label>
                        <label className="block text-sm text-[#c5c1b6]">
                          پایان اشتراک
                          <input className={inputClass} name="expiry_date" type="date" />
                        </label>
                      </div>
                    ),
                    branding: (
                      <div className="space-y-5">
                        <label className="block text-sm text-[#c5c1b6]">
                          لوگوی فروشگاه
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
                          <input name="logo_url" type="hidden" value={directLogoUrl} />
                          {logoProgress > 0 ? <UploadProgress value={logoProgress} /> : null}
                        </label>
                        <ThemeSettingsFields
                          defaultCurrencies={
                            enabledModules.includes("gold_prices")
                              ? ["USD", "XAU", "18K", "BUBBLE"]
                              : ["USD", "EUR", "AED", "TRY", "CNY"]
                          }
                          key={`${templateId}-${enabledModules.includes("gold_prices")}`}
                          showMarketSettings
                          showGoldSettings={enabledModules.includes("gold_prices")}
                          templateId={templateId}
                        />
                      </div>
                    ),
                    modules: (
                      <div className="grid gap-4">
                        <BusinessModulesFields
                          categories={categories}
                          inputClass={inputClass}
                          onModulesChange={setEnabledModules}
                        />
                      </div>
                    ),
                    ai: <AiProviderFields />,
                    identity: (
                      <fieldset className="rounded-xl border border-white/[0.08] p-4 sm:p-5">
                        <legend className="px-2 text-sm font-medium text-[#e5e0d4]">اطلاعات احراز هویت و تماس</legend>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <input className={inputClass} maxLength={120} name="kyc_full_name" placeholder="نام و نام خانوادگی" />
                          <input className={inputClass} maxLength={30} name="kyc_national_id" placeholder="کد ملی / شناسه ملی" />
                          <input className={inputClass} maxLength={40} name="kyc_phone" placeholder="شماره تماس مالک" />
                          <input className={inputClass} maxLength={1000} name="kyc_address" placeholder="نشانی کسب‌وکار" />
                          <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
                            شماره‌های تماس (هر شماره در یک خط)
                            <textarea className={`${inputClass} min-h-20 py-3`} maxLength={500} name="phone_numbers" rows={2} />
                          </label>
                          <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
                            نشانی فروشگاه
                            <textarea className={`${inputClass} min-h-20 py-3`} maxLength={1000} name="address_text" rows={2} />
                          </label>
                          <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
                            لینک موقعیت مکانی نقشه
                            <input className={inputClass} name="location_url" type="url" />
                          </label>
                          <label className="block text-sm text-[#c5c1b6]">
                            اینستاگرام
                            <input className={inputClass} name="instagram_url" type="url" />
                          </label>
                          <label className="block text-sm text-[#c5c1b6]">
                            تلگرام
                            <input className={inputClass} name="telegram_url" type="url" />
                          </label>
                          <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
                            واتساپ
                            <input className={inputClass} name="whatsapp_url" type="url" />
                          </label>
                        </div>
                      </fieldset>
                    ),
                  }}
                </TenantFormTabs>

                {state.error ? <p className="mt-5 rounded-xl border border-red-400/20 bg-red-400/[0.07] px-4 py-3 text-sm text-red-200" role="alert">{state.error}</p> : null}
                {state.success ? <p className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] px-4 py-3 text-sm text-emerald-200" role="status">{state.success}</p> : null}
              </div>

              <div className="flex items-center gap-3 border-t border-white/[0.07] px-6 py-4 sm:px-8">
                <button className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-[#d6ad56] px-4 text-sm font-semibold text-[#211a0d] hover:bg-[#e2bf70] disabled:opacity-70" disabled={pending} type="submit">
                  {pending ? "در حال ثبت..." : "ثبت فروشگاه"}
                </button>
                <button className="h-11 rounded-xl border border-white/10 px-5 text-sm text-[#c7c3b9] hover:bg-white/[0.05]" onClick={close} type="button">انصراف</button>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </>
  );
}

const inputClass =
  "mt-2 h-11 w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 text-sm text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60";

function UploadProgress({ value }: { value: number }) {
  return <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-[#d6ad56]" style={{ width: `${value}%` }} /></div>;
}

function PlusIcon() {
  return <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 20 20"><path d="M10 4v12M4 10h12" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></svg>;
}

function CloseIcon() {
  return <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 20 20"><path d="m5 5 10 10M15 5 5 15" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" /></svg>;
}
