"use client";

import { useState } from "react";
import {
  DEFAULT_TENANT_AI_CONFIG,
  DEFAULT_TENANT_AI_PROVIDERS,
  TENANT_AI_CAPABILITIES,
  TENANT_AI_CAPABILITY_LABELS,
  TENANT_AI_PROVIDER_LABELS,
  type TenantAiCapability,
  type TenantAiConfig,
  type TenantAiProvider,
  type TenantAiProviderId,
} from "@/lib/tenant-ai";
import { pingTenantAiProvider } from "./actions";

const inputClass =
  "h-10 w-full rounded-lg border border-white/10 bg-[#10100f] px-3 text-xs text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60";

export default function AiProviderFields({
  defaultValue = DEFAULT_TENANT_AI_PROVIDERS,
  tenantId,
  config = DEFAULT_TENANT_AI_CONFIG,
  showProviderOverrides = false,
}: {
  defaultValue?: TenantAiProvider[];
  tenantId?: string;
  config?: TenantAiConfig;
  showProviderOverrides?: boolean;
}) {
  const normalized = new Map(defaultValue.map((item) => [item.provider, item]));
  const [providers, setProviders] = useState(
    DEFAULT_TENANT_AI_PROVIDERS.map((item) => normalized.get(item.provider) ?? item),
  );
  const [pinging, setPinging] = useState<TenantAiProviderId | null>(null);
  const [pingMessages, setPingMessages] = useState<
    Partial<Record<TenantAiProviderId, { ok: boolean; message: string }>>
  >({});

  function updateProvider(
    provider: TenantAiProviderId,
    patch: Partial<TenantAiProvider>,
  ) {
    setProviders((current) =>
      current.map((item) => item.provider === provider ? { ...item, ...patch } : item),
    );
  }

  function move(provider: TenantAiProviderId, direction: -1 | 1) {
    setProviders((current) => {
      const sorted = [...current].sort((a, b) => a.priority - b.priority);
      const index = sorted.findIndex((item) => item.provider === provider);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= sorted.length) return current;
      const next = [...sorted];
      [next[index], next[target]] = [next[target], next[index]];
      return next.map((item, order) => ({ ...item, priority: order + 1 }));
    });
  }

  async function ping(provider: TenantAiProvider) {
    setPinging(provider.provider);
    setPingMessages((current) => ({ ...current, [provider.provider]: undefined }));
    try {
      const result = await pingTenantAiProvider({
        provider: provider.provider,
        apiKey: provider.apiKey,
        model: provider.model,
        tenantId,
      });
      setPingMessages((current) => ({
        ...current,
        [provider.provider]: result,
      }));
    } finally {
      setPinging(null);
    }
  }

  return (
    <section className="space-y-5">
      <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
        <h3 className="text-sm font-semibold text-[#e2c16d]">
          تنظیمات جامع دستیار و تولید محتوا
        </h3>
        <p className="mt-1 text-xs leading-5 text-[#8f8c81]">
          این تنظیمات برای چت سایت، پاسخ به مشتری، تولید توضیح محصول، مقاله و سایر
          محتوای مرتبط استفاده می‌شوند.
        </p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <label className="text-xs text-[#aaa79b]">
            نام دستیار
            <input
              className={inputClass}
              defaultValue={config.assistantName}
              maxLength={120}
              name="ai_config_assistant_name"
              placeholder="مثلاً مشاور فنی خودرو"
            />
          </label>
          <label className="text-xs text-[#aaa79b]">
            نقش دستیار
            <select
              className={inputClass}
              defaultValue={config.mode}
              name="ai_config_mode"
            >
              <option value="site">تخصصی سایت و محصولات</option>
              <option value="secretary">منشی فروشگاه و هماهنگی سفارش</option>
              <option value="general">مشاور گسترده در موضوعات مجاز</option>
            </select>
          </label>
          <label className="text-xs text-[#aaa79b] sm:col-span-2">
            حوزه تخصص و دانش اصلی
            <input
              className={inputClass}
              defaultValue={config.expertise}
              maxLength={1000}
              name="ai_config_expertise"
              placeholder="مثلاً خودرو و قطعات؛ طلا و جواهر؛ پزشکی زیبایی؛ غذا و رستوران؛ املاک"
            />
          </label>
          <label className="text-xs text-[#aaa79b]">
            منبع دانش
            <select
              className={inputClass}
              defaultValue={config.knowledge}
              name="ai_config_knowledge"
            >
              <option value="catalog">فقط اطلاعات قطعی فروشگاه و محصولات</option>
              <option value="business">دانش عمومی مرتبط با حوزه کسب‌وکار</option>
              <option value="broad">پاسخ گسترده در موضوعات مجاز</option>
            </select>
          </label>
          <label className="text-xs text-[#aaa79b]">
            دامنهٔ پاسخ
            <select
              className={inputClass}
              defaultValue={config.scope}
              name="ai_config_scope"
            >
              <option value="master">حالت مستر — همهٔ بخش‌ها و همهٔ موضوعات</option>
              <option value="domain">فقط حوزهٔ همین فروشگاه</option>
            </select>
          </label>
          <label className="text-xs text-[#aaa79b]">
            سقف پیام هر مشتری در روز
            <input
              className={inputClass}
              defaultValue={config.dailyMessageLimit}
              max={500}
              min={5}
              name="ai_config_daily_message_limit"
              required
              type="number"
            />
          </label>
          <label className="text-xs text-[#aaa79b]">
            لحن
            <select
              className={inputClass}
              defaultValue={config.tone}
              name="ai_config_tone"
            >
              <option value="professional">حرفه‌ای</option>
              <option value="friendly">صمیمی</option>
              <option value="sales">فروش‌محور بدون اغراق</option>
              <option value="expert">تخصصی و فنی</option>
              <option value="supportive">همدل و پشتیبان</option>
            </select>
          </label>
          <label className="text-xs text-[#aaa79b]">
            طول پاسخ
            <select
              className={inputClass}
              defaultValue={config.responseLength}
              name="ai_config_response_length"
            >
              <option value="concise">کوتاه</option>
              <option value="balanced">متوسط</option>
              <option value="detailed">کامل و مرحله‌ای</option>
            </select>
          </label>
          <label className="text-xs text-[#aaa79b]">
            مخاطب
            <input
              className={inputClass}
              defaultValue={config.audience}
              maxLength={500}
              name="ai_config_audience"
            />
          </label>
          <label className="text-xs text-[#aaa79b]">
            موضوعات مجاز (هر مورد در یک خط)
            <textarea
              className="mt-2 min-h-24 w-full rounded-lg border border-white/10 bg-[#10100f] p-3 text-xs leading-6"
              defaultValue={config.allowedTopics}
              maxLength={3000}
              name="ai_config_allowed_topics"
              placeholder={"محصولات\nقیمت‌ها\nارسال و زمان تحویل"}
            />
          </label>
          <label className="text-xs text-[#aaa79b]">
            موضوعات ممنوع یا خارج از تخصص
            <textarea
              className="mt-2 min-h-24 w-full rounded-lg border border-white/10 bg-[#10100f] p-3 text-xs leading-6"
              defaultValue={config.forbiddenTopics}
              maxLength={3000}
              name="ai_config_forbidden_topics"
              placeholder={"سیاست\nموضوعات پزشکی\nموضوعات غیرمرتبط"}
            />
          </label>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["ai_config_no_guessing", "اطلاعات و مشخصات را حدس نزند", config.requireNoGuessing],
            ["ai_config_cite_uncertainty", "کمبود داده را صریح اعلام کند", config.citeUncertainty],
            ["ai_config_use_catalog", "فرصت‌طلبانه از کاتالوگ استفاده کند", config.useCatalog],
            ["ai_config_use_contact", "برای پیگیری به اطلاعات تماس ارجاع بدهد", config.useContactInfo],
            ["ai_config_content_seo", "محتوا برای SEO بهینه شود", config.contentSeo],
            ["ai_config_content_markdown", "ساختار Markdown تولید شود", config.contentMarkdown],
            ["ai_config_allow_booking", "هوش مصنوعی درخواست رزرو/نوبت ثبت کند", config.allowAiBooking],
          ].map(([name, label, checked]) => (
            <label className="flex items-center gap-2 text-xs text-[#c5c1b6]" key={String(name)}>
              <input defaultChecked={Boolean(checked)} name={String(name)} type="checkbox" />
              {label}
            </label>
          ))}
        </div>
        <label className="mt-4 block text-xs text-[#aaa79b]">
          دستورالعمل اختصاصی هوش مصنوعی
          <textarea
            className="mt-2 min-h-28 w-full rounded-lg border border-white/10 bg-[#10100f] p-3 text-xs leading-6"
            defaultValue={config.customPrompt}
            maxLength={12000}
            name="ai_config_custom_prompt"
            placeholder="قوانین و استثناهای مخصوص این کسب‌وکار را بنویس. نوع کسب‌وکار و تخصص فروشگاه به‌صورت پویا به مدل تزریق می‌شوند."
          />
        </label>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <label className="text-xs text-[#aaa79b]">
            دستور تولید محصول/خدمت
            <textarea
              className="mt-2 min-h-24 w-full rounded-lg border border-white/10 bg-[#10100f] p-3 text-xs leading-6"
              defaultValue={config.contentProductPrompt}
              maxLength={12000}
              name="ai_config_product_prompt"
            />
          </label>
          <label className="text-xs text-[#aaa79b]">
            دستور تولید مقاله و محتوای آموزشی
            <textarea
              className="mt-2 min-h-24 w-full rounded-lg border border-white/10 bg-[#10100f] p-3 text-xs leading-6"
              defaultValue={config.contentArticlePrompt}
              maxLength={12000}
              name="ai_config_article_prompt"
            />
          </label>
          <label className="text-xs text-[#aaa79b] lg:col-span-2">
            دستور تولید کپشن و سناریوی ریلز
            <textarea
              className="mt-2 min-h-20 w-full rounded-lg border border-white/10 bg-[#10100f] p-3 text-xs leading-6"
              defaultValue={config.contentReelPrompt}
              maxLength={12000}
              name="ai_config_reel_prompt"
            />
          </label>
        </div>
        <div className="mt-4 rounded-xl border border-white/[0.08] bg-black/20 p-3">
          <p className="text-xs font-semibold text-[#e2c16d]">
            دسترسی‌های هوش مصنوعی این فروشگاه
          </p>
          <p className="mt-1 text-[11px] leading-5 text-[#8f8c81]">
            فقط موارد تیک‌خورده در چت سایت، استودیوی محتوا و تولید متن فعال
            می‌شوند؛ خاموش‌کردن هر مورد همان لحظه در API هم اعمال می‌شود.
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {TENANT_AI_CAPABILITIES.map((capability: TenantAiCapability) => (
              <label
                className="flex items-center gap-2 text-xs text-[#c5c1b6]"
                key={capability}
              >
                <input
                  defaultChecked={config.capabilities.includes(capability)}
                  name={`ai_cap_${capability}`}
                  type="checkbox"
                />
                {TENANT_AI_CAPABILITY_LABELS[capability]}
              </label>
            ))}
          </div>
          <input name="ai_caps_present" type="hidden" value="1" />
        </div>
        <input name="ai_config_present" type="hidden" value="1" />
      </div>
      {showProviderOverrides ? (
        <>
        <div>
          <h3 className="text-sm font-semibold text-[#e2c16d]">سرویس‌دهنده‌های هوش مصنوعی</h3>
          <p className="mt-1 text-xs leading-5 text-[#8f8c81]">
            اولویت ۱ ابتدا استفاده می‌شود. فقط سرویس‌دهنده‌های دارای کلید معتبر را فعال کنید.
          </p>
        </div>
        <div className="space-y-3 rounded-xl border border-white/[0.08] p-3">
        <div className="hidden grid-cols-[5rem_minmax(7rem,.7fr)_minmax(10rem,1fr)_minmax(10rem,1fr)_8rem_6rem] gap-3 px-3 text-xs text-[#aaa79b] xl:grid">
          <span>فعال</span>
          <span>سرویس</span>
          <span>API Key</span>
          <span>مدل</span>
          <span>اولویت</span>
          <span>اتصال</span>
        </div>
            {providers
              .slice()
              .sort((a, b) => a.priority - b.priority)
              .map((provider) => (
                <div className="grid min-w-0 gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 sm:grid-cols-2 xl:grid-cols-[5rem_minmax(7rem,.7fr)_minmax(10rem,1fr)_minmax(10rem,1fr)_8rem_6rem]" key={provider.provider}>
                  <label className="flex items-center gap-2 xl:block">
                    <span className="text-xs text-[#aaa79b] xl:hidden">فعال</span>
                    <input
                      aria-label={`فعال‌سازی ${TENANT_AI_PROVIDER_LABELS[provider.provider]}`}
                      checked={provider.enabled}
                      name={`ai_${provider.provider}_enabled`}
                      onChange={(event) => updateProvider(provider.provider, { enabled: event.target.checked })}
                      type="checkbox"
                    />
                  </label>
                  <div className="min-w-0 font-medium text-[#e5e0d4]">
                    <span className="mb-1 block text-xs font-normal text-[#aaa79b] xl:hidden">سرویس</span>
                    {TENANT_AI_PROVIDER_LABELS[provider.provider]}
                  </div>
                  <label className="min-w-0">
                    <span className="mb-1 block text-xs text-[#aaa79b] xl:hidden">API Key</span>
                    <input
                      autoComplete="off"
                      className={inputClass}
                      dir="ltr"
                      maxLength={500}
                      name={`ai_${provider.provider}_api_key`}
                      onChange={(event) => updateProvider(provider.provider, { apiKey: event.target.value })}
                      placeholder={provider.hasKey ? "کلید قبلی حفظ می‌شود" : "sk-..."}
                      type="password"
                      value={provider.apiKey}
                    />
                    <input
                      name={`ai_${provider.provider}_has_key`}
                      type="hidden"
                      value={provider.hasKey ? "1" : "0"}
                    />
                  </label>
                  <label className="min-w-0">
                    <span className="mb-1 block text-xs text-[#aaa79b] xl:hidden">مدل</span>
                    <input
                      className={inputClass}
                      dir="ltr"
                      maxLength={200}
                      name={`ai_${provider.provider}_model`}
                      onChange={(event) => updateProvider(provider.provider, { model: event.target.value })}
                      required={provider.enabled}
                      value={provider.model}
                    />
                  </label>
                  <div className="min-w-0">
                    <span className="mb-1 block text-xs text-[#aaa79b] xl:hidden">اولویت</span>
                    <div className="flex items-center gap-1" dir="ltr">
                      <button
                        aria-label="افزایش اولویت"
                        className="h-9 w-8 rounded-lg border border-white/10 text-[#d6ad56] hover:bg-white/[0.06]"
                        onClick={() => move(provider.provider, -1)}
                        type="button"
                      >
                        ↑
                      </button>
                      <input
                        aria-label="عدد اولویت"
                        className={`${inputClass} w-12 px-1 text-center`}
                        max={99}
                        min={1}
                        name={`ai_${provider.provider}_priority`}
                        onChange={(event) => updateProvider(provider.provider, { priority: Number(event.target.value) || 1 })}
                        type="number"
                        value={provider.priority}
                      />
                      <button
                        aria-label="کاهش اولویت"
                        className="h-9 w-8 rounded-lg border border-white/10 text-[#d6ad56] hover:bg-white/[0.06]"
                        onClick={() => move(provider.provider, 1)}
                        type="button"
                      >
                        ↓
                      </button>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <span className="mb-1 block text-xs text-[#aaa79b] xl:hidden">اتصال</span>
                    <button
                      className="h-9 rounded-lg border border-[#d6ad56]/30 px-3 text-[#e2c16d] hover:bg-[#d6ad56]/10 disabled:opacity-50"
                      disabled={(!provider.apiKey && !provider.hasKey) || pinging !== null}
                      onClick={() => void ping(provider)}
                      type="button"
                    >
                      {pinging === provider.provider ? "در حال Ping..." : "Ping"}
                    </button>
                    {pingMessages[provider.provider] ? (
                      <p className={`mt-2 max-w-36 leading-4 ${pingMessages[provider.provider]?.ok ? "text-emerald-300" : "text-red-300"}`}>
                        {pingMessages[provider.provider]?.message}
                      </p>
                    ) : null}
                  </div>
                </div>
              ))}
        </div>
        </>
      ) : (
        <div className="rounded-xl border border-[#d6ad56]/20 bg-[#d6ad56]/[0.05] p-4 text-xs leading-6 text-[#bdb9ad]">
          کلید API و مدل هوش مصنوعی در بخش «هوش مصنوعی سراسری با APInex»
          صفحه مدیریت مادر تنظیم می‌شوند و به همه فروشگاه‌ها ارث‌بری می‌شوند.
          در این بخش فقط شخصیت و محدوده پاسخ همین فروشگاه را تعیین کنید.
        </div>
      )}
    </section>
  );
}
