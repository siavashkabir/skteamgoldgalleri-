"use client";

import { useActionState } from "react";
import { saveMasterAiSettings, type TenantActionState } from "./actions";

const initialState: TenantActionState = {};
const capabilities = [
  { id: "tenant_settings", label: "اطلاعات و تنظیمات فروشگاه" },
  { id: "storefront_copy", label: "متن‌ها و عنوان‌های ویترین" },
  { id: "theme", label: "رنگ‌ها و پوسته" },
  { id: "categories", label: "دسته‌بندی‌ها و موضوعات" },
  { id: "products", label: "محصولات فروشگاه" },
] as const;

type Settings = {
  enabled: boolean;
  assistantName: string;
  personality: string;
  instructions: string;
  capabilities: string[];
  temperature: number;
  maxTokens: number;
};

export default function MasterAiSettingsForm({
  settings,
}: {
  settings: Settings;
}) {
  const [state, action, pending] = useActionState(saveMasterAiSettings, initialState);

  return (
    <form action={action} className="rounded-2xl border border-[#d6ad56]/15 bg-[#171716] p-5 sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#e9e5db]">شخصیت و دستورهای دستیار مستر</h3>
          <p className="mt-1 text-xs leading-5 text-[#858378]">
            این پروفایل فقط برای دستیار مستر است؛ دستورها و شخصیت AI هر فروشگاه جدا می‌ماند. اتصال از همان کلید سراسری استفاده می‌کند.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-[#c5c1b6]">
          <input defaultChecked={settings.enabled} name="master_ai_enabled" type="checkbox" />
          فعال باشد
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-xs text-[#c5c1b6]">
          نام دستیار
          <input
            className={inputClass}
            defaultValue={settings.assistantName}
            maxLength={80}
            name="master_ai_name"
            required
          />
        </label>
        <label className="text-xs text-[#c5c1b6]">
          دمای خلاقیت پاسخ (۰ تا ۱)
          <input
            className={inputClass}
            defaultValue={settings.temperature}
            max={1}
            min={0}
            name="master_ai_temperature"
            required
            step="0.1"
            type="number"
          />
        </label>
        <label className="text-xs text-[#c5c1b6] sm:col-span-2">
          شخصیت و لحن
          <textarea
            className={`${inputClass} min-h-20 py-3`}
            defaultValue={settings.personality}
            maxLength={2000}
            name="master_ai_personality"
            placeholder="مثلاً: حرفه‌ای، صمیمی، دقیق و فارسی‌زبان"
            rows={3}
          />
        </label>
        <label className="text-xs text-[#c5c1b6] sm:col-span-2">
          دستور ثابت و شرح وظایف
          <textarea
            className={`${inputClass} min-h-36 py-3 leading-6`}
            defaultValue={settings.instructions}
            maxLength={8000}
            name="master_ai_instructions"
            placeholder="وظایف مجاز، محدودیت‌ها، معیارهای نوشتار و اولویت‌های پلتفرم را یک‌بار توضیح بده. این متن فقط به دستیار مستر می‌رسد."
            rows={6}
          />
          <span className="mt-1 block text-[11px] text-[#77766e]">حداکثر ۸۰۰۰ نویسه؛ در هر گفت‌وگوی مستر به‌طور خودکار اعمال می‌شود.</span>
        </label>
        <fieldset className="rounded-xl border border-white/[0.08] p-4 sm:col-span-2">
          <legend className="px-2 text-xs font-semibold text-[#e2c16d]">حوزه‌های مجاز دستیار</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {capabilities.map((item) => (
              <label className="flex items-center gap-2 text-xs text-[#c5c1b6]" key={item.id}>
                <input
                  defaultChecked={settings.capabilities.includes(item.id)}
                  name="master_ai_capability"
                  type="checkbox"
                  value={item.id}
                />
                {item.label}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="text-xs text-[#c5c1b6] sm:col-span-2">
          حداکثر طول پاسخ (توکن)
          <input
            className={inputClass}
            defaultValue={settings.maxTokens}
            max={4000}
            min={300}
            name="master_ai_max_tokens"
            required
            step="100"
            type="number"
          />
        </label>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button className="h-11 rounded-xl bg-[#d6ad56] px-4 text-sm font-semibold text-[#211a0d] disabled:opacity-60" disabled={pending} type="submit">
          {pending ? "در حال ذخیره…" : "ذخیره تنظیمات دستیار مستر"}
        </button>
        {state.error || state.success ? (
          <p className={`text-sm ${state.error ? "text-red-300" : "text-emerald-300"}`} role={state.error ? "alert" : "status"}>
            {state.error ?? state.success}
          </p>
        ) : null}
      </div>
      <p className="mt-4 text-[11px] leading-5 text-[#77766e]">
        کلید و ارائه‌دهنده در بخش «هوش مصنوعی سراسری» مدیریت می‌شوند. این تنظیمات با ai_config یا پرامپت اختصاصی هیچ فروشگاهی مخلوط نمی‌شوند.
      </p>
    </form>
  );
}

const inputClass = "mt-2 h-11 w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 text-sm text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60";
