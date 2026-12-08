"use client";

import { useActionState, useEffect, useState } from "react";
import {
  detectPlatformTemperatureLimit,
  listAllPlatformAiModels,
  saveMasterAiSettings,
  type TenantActionState,
} from "./actions";

const initialState: TenantActionState = {};
const MANUAL_MODEL = "__manual__";
const capabilities = [
  { id: "tenant_settings", label: "اطلاعات و تنظیمات فروشگاه" },
  { id: "storefront_copy", label: "متن‌ها و عنوان‌های ویترین" },
  { id: "theme", label: "رنگ‌ها و پوسته" },
  { id: "categories", label: "دسته‌بندی‌ها و موضوعات" },
  { id: "products", label: "محصولات فروشگاه" },
  { id: "content_media", label: "تولید متن محتوا (مقاله، ریلز، توضیح محصول)" },
  { id: "articles", label: "ساخت و جای‌گذاری مقاله در سایت" },
] as const;

type Settings = {
  enabled: boolean;
  assistantName: string;
  personality: string;
  instructions: string;
  capabilities: string[];
  model: string;
  temperature: number;
  temperatureLimit: number;
  maxTokens: number;
};

export default function MasterAiSettingsForm({
  settings,
  testModel,
  modelChoices = [],
}: {
  settings: Settings;
  testModel: string;
  modelChoices?: string[];
}) {
  const [state, action, pending] = useActionState(saveMasterAiSettings, initialState);
  const [personality, setPersonality] = useState(settings.personality);
  const [modelChoice, setModelChoice] = useState(settings.model);
  const [manualModel, setManualModel] = useState(false);
  const [modelGroups, setModelGroups] = useState<
    Array<{ label: string; models: string[] }>
  >([]);
  const [keyStatus, setKeyStatus] = useState<
    Array<{ label: string; ok: boolean; count: number; error?: string }>
  >([]);
  const modelGroupsForSelect = (() => {
    const groups = modelGroups.map((group) => ({
      ...group,
      models: [...group.models],
    }));
    const known = new Set(groups.flatMap((group) => group.models));
    const missing = modelChoices.filter((model) => !known.has(model));
    if (missing.length) {
      groups.unshift({ label: "مدل‌های ذخیره‌شده", models: missing });
    }
    return groups;
  })();

  useEffect(() => {
    let active = true;
    void listAllPlatformAiModels()
      .then((result) => {
        if (!active) return;
        setModelGroups(result.groups);
        setKeyStatus(result.sources);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);
  const [temperature, setTemperature] = useState(settings.temperature);
  const [temperatureLimitInput, setTemperatureLimitInput] = useState(settings.temperatureLimit.toFixed(1));
  const [detectingLimit, setDetectingLimit] = useState(false);
  const [limitDetection, setLimitDetection] = useState<{ ok: boolean; message: string } | null>(null);
  const temperatureLimit = Number(temperatureLimitInput);
  const safeTemperatureLimit = Number.isFinite(temperatureLimit) && temperatureLimit >= 0 && temperatureLimit <= 2
    ? temperatureLimit
    : 0;

  async function detectTemperatureLimit() {
    setDetectingLimit(true);
    setLimitDetection(null);
    try {
      const result = await detectPlatformTemperatureLimit({ model: testModel });
      setLimitDetection(result);
      if (result.ok && typeof result.limit === "number") {
        const limit = Math.round(result.limit * 10) / 10;
        setTemperatureLimitInput(limit.toFixed(1));
        setTemperature((current) => Math.min(current, limit));
      }
    } catch (error) {
      setLimitDetection({
        ok: false,
        message: error instanceof Error ? error.message : "تشخیص سقف دما ناموفق بود.",
      });
    } finally {
      setDetectingLimit(false);
    }
  }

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
        <div className="text-xs text-[#c5c1b6] sm:col-span-2">
          <label className="block">
            مدل اختصاصی دستیار مستر
            <select
              className={`${inputClass} font-mono`}
              dir="ltr"
              onChange={(event) => {
                const value = event.target.value;
                if (value === MANUAL_MODEL) {
                  setManualModel(true);
                  return;
                }
                setManualModel(false);
                setModelChoice(value);
              }}
              value={manualModel ? MANUAL_MODEL : modelChoice}
            >
              <option value="">خودکار — مدل گفتگوی سراسری</option>
              {modelChoice &&
              !modelGroupsForSelect.some((group) => group.models.includes(modelChoice)) ? (
                <option value={modelChoice}>{modelChoice} · فعلی</option>
              ) : null}
              {modelGroupsForSelect.map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.models.map((item) => (
                    <option key={`${group.label}-${item}`} value={item}>
                      {item}
                    </option>
                  ))}
                </optgroup>
              ))}
              <option value={MANUAL_MODEL}>شناسهٔ دستی مدل…</option>
            </select>
          </label>
          {manualModel ? (
            <label className="mt-2 block">
              شناسهٔ مدل
              <input
                className={`${inputClass} font-mono`}
                defaultValue={modelChoice}
                dir="ltr"
                maxLength={120}
                name="master_ai_model"
                placeholder="مثلاً free/gpt-6-luna"
              />
            </label>
          ) : (
            <input name="master_ai_model" type="hidden" value={modelChoice} />
          )}
          <span className="mt-1 block text-[11px] leading-5 text-[#77766e]">
            مدل دستیار مستر جدا از مدل فروشگاه‌ها انتخاب می‌شود. فهرست از همهٔ کلیدهای فعال
            (اصلی و پشتیبان) خوانده می‌شود. وقتی مدلی انتخاب شود، دستیار فقط با همان مدل پاسخ
            می‌دهد؛ اگر پاسخ ندهد، سیستم موقتاً به مدل‌های پشتیبان برمی‌گردد.
          </span>
          <ul className="mt-2 space-y-1 text-[11px] leading-5">
            {keyStatus.length ? (
              keyStatus.map((item) => (
                <li
                  className={item.ok ? "text-emerald-300/80" : "text-red-300/80"}
                  key={item.label}
                >
                  {item.label}: {item.ok ? `${item.count} مدل` : item.error ?? "پاسخ نداد"}
                </li>
              ))
            ) : (
              <li className="text-[#77766e]">
                هنوز کلید فعالی ذخیره نشده است؛ در بخش‌های بالا کلید وارد کن.
              </li>
            )}
          </ul>
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs text-[#c5c1b6]">
            سقف دمای قابل‌تنظیم برای اتصال/کلید (۰ تا ۲)
            <input
              className={inputClass}
              max={2}
              min={0}
              name="master_ai_temperature_limit"
              onChange={(event) => {
                const next = event.target.value;
                setTemperatureLimitInput(next);
                const parsed = Number(next);
                if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 2) {
                  setTemperature((current) => Math.min(current, parsed));
                }
              }}
              required
              step="0.1"
              type="number"
              value={temperatureLimitInput}
            />
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              className="rounded-lg border border-[#d6ad56]/30 px-3 py-2 text-xs text-[#e2c16d] hover:bg-[#d6ad56]/[0.08] disabled:opacity-50"
              disabled={detectingLimit || !testModel}
              onClick={() => void detectTemperatureLimit()}
              type="button"
            >
              {detectingLimit ? "در حال آزمون…" : "تشخیص خودکار سقف از کلید"}
            </button>
            <span className="text-[10px] text-[#77766e]">
              مدل آزمون: <span dir="ltr">{testModel || "ذخیره نشده"}</span>
            </span>
          </div>
          {limitDetection ? (
            <p className={`mt-2 text-[11px] leading-5 ${limitDetection.ok ? "text-emerald-300" : "text-red-300"}`} role={limitDetection.ok ? "status" : "alert"}>
              {limitDetection.message}
            </p>
          ) : null}
          <label className="mt-4 block text-xs text-[#c5c1b6]">
            دمای خلاقیت پاسخ
            <span className="float-left font-mono text-[#e2c16d]" dir="ltr">
              {temperature.toLocaleString("fa-IR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
            </span>
            <input
              aria-label="دمای خلاقیت پاسخ"
              aria-valuetext={`${temperature.toFixed(1)} از سقف ${safeTemperatureLimit.toFixed(1)}`}
              className="mt-3 h-2 w-full cursor-pointer accent-[#d6ad56]"
              max={safeTemperatureLimit}
              min={0}
              name="master_ai_temperature"
              onChange={(event) => setTemperature(Number(event.target.value))}
              step="0.1"
              type="range"
              value={Math.min(temperature, safeTemperatureLimit)}
            />
            <span className="mt-2 flex justify-between text-[10px] text-[#858378]" dir="ltr">
              <span>0 · کمترین تنوع</span>
              <span>{safeTemperatureLimit.toFixed(1)} · بیشترین مجاز</span>
            </span>
          </label>
          <p className="mt-2 text-[11px] leading-5 text-[#77766e]">
            تشخیص، چند درخواست کوتاه یک‌توکنی با کلید ذخیره‌شده و مدل فعال می‌فرستد و ممکن است مصرف ناچیزی داشته باشد. مقدار ۲ حد رایج OpenAI Chat Completions است؛ نتیجهٔ آزمون، سقف مدل و ارائه‌دهندهٔ فعلی را مشخص می‌کند.
          </p>
        </div>
        <fieldset className="rounded-2xl border border-[#d6ad56]/20 bg-[#10100f]/60 p-4 sm:col-span-2">
          <legend className="px-2 text-xs font-semibold text-[#e2c16d]">شخصیت و لحن دستیار مستر</legend>
          <p className="text-[11px] leading-5 text-[#858378]">
            لحن پاسخ‌ها را مستقل از فروشگاه‌ها انتخاب کن؛ این بخش فقط روی شیوهٔ صحبت اثر دارد و حوزهٔ کاری دستیار را تغییر نمی‌دهد.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              className="rounded-lg border border-white/10 px-3 py-1.5 text-[11px] text-[#c5c1b6] hover:bg-white/[0.04]"
              onClick={() => setPersonality("گرم، صمیمی، محبت‌آمیز و شوخ‌طبع باش؛ مثل یک همراه نزدیک و دلسوز صحبت کن، اما در کارهای پنل دقیق و روشن بمان.")}
              type="button"
            >
              صمیمی و محبت‌آمیز
            </button>
            <button
              className="rounded-lg border border-white/10 px-3 py-1.5 text-[11px] text-[#c5c1b6] hover:bg-white/[0.04]"
              onClick={() => setPersonality("حرفه‌ای، رسمی، دقیق و فارسی‌زبان باش؛ پاسخ‌ها را کوتاه، روشن و کاربردی ارائه کن.")}
              type="button"
            >
              رسمی و دقیق
            </button>
          </div>
          <textarea
            className={`${inputClass} min-h-20 py-3`}
            maxLength={2000}
            name="master_ai_personality"
            onChange={(event) => setPersonality(event.target.value)}
            placeholder="مثلاً: حرفه‌ای، صمیمی، دقیق و فارسی‌زبان"
            rows={3}
            value={personality}
          />
        </fieldset>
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
