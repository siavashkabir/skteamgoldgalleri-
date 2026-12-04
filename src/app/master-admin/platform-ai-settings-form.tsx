"use client";

import { useActionState, useState } from "react";
import {
  listPlatformAiModels,
  pingPlatformAiProvider,
  savePlatformAiSettings,
} from "./actions";
import { APINEX_AUTO_MODEL } from "@/lib/tenant-ai";

const DEFAULT_FREE_MODELS = [
  "free/glm-5.3-flash",
  "free/deepseek-v4.1-flash",
  "free/deepseek-v4-flash-0731",
  "free/gemini-4-hydrogen",
  "free/gpt-6-luna",
  "free/kimi-k3",
  "free/gemini-3.8-flash",
];

export default function PlatformAiSettingsForm({
  enabled,
  hasKey,
  baseUrl,
  model,
  mediaModel: initialMediaModel,
  codingModel: initialCodingModel,
}: {
  enabled: boolean;
  hasKey: boolean;
  baseUrl: string;
  model: string;
  mediaModel: string;
  codingModel: string;
}) {
  const [state, action, pending] = useActionState(savePlatformAiSettings, {});
  const [apiKey, setApiKey] = useState("");
  const [providerUrl, setProviderUrl] = useState(baseUrl);
  const [providerModel, setProviderModel] = useState(model);
  const [mediaModel, setMediaModel] = useState(initialMediaModel);
  const [codingModel, setCodingModel] = useState(initialCodingModel);
  const [models, setModels] = useState(DEFAULT_FREE_MODELS);
  const [loadingModels, setLoadingModels] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [pingResult, setPingResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  async function ping() {
    setPinging(true);
    setPingResult(null);
    try {
      setPingResult(
        await pingPlatformAiProvider({
          apiKey,
          baseUrl: providerUrl,
          model: providerModel,
        }),
      );
    } finally {
      setPinging(false);
    }
  }

  async function refreshModels() {
    setLoadingModels(true);
    setPingResult(null);
    try {
      const result = await listPlatformAiModels({
        apiKey,
        baseUrl: providerUrl,
      });
      if (result.models.length) {
        setModels(result.models);
        setPingResult({
          ok: true,
          message: `${result.models.length} مدل APInex پیدا شد.`,
        });
      } else {
        setPingResult({
          ok: false,
          message: result.error ?? "مدلی دریافت نشد.",
        });
      }
    } finally {
      setLoadingModels(false);
    }
  }

  return (
    <form
      action={action}
      className="mb-8 rounded-2xl border border-white/[0.07] bg-[#171716] p-5"
    >
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1.2fr_auto]">
        <label className="text-sm text-[#c5c1b6]">
          کلید API
          <input
            autoComplete="off"
            className={inputClass}
            dir="ltr"
            maxLength={500}
            name="platform_ai_api_key"
            onChange={(event) => setApiKey(event.target.value)}
            placeholder={hasKey ? "کلید سراسری قبلی حفظ می‌شود" : "sk-apx-..."}
            type="password"
            value={apiKey}
          />
          <span className="mt-2 block text-xs text-white/45">
            {hasKey
              ? "کلید رمزگذاری‌شده روی سرور ذخیره شده است."
              : "کلید فقط در سرور رمزگذاری و ذخیره می‌شود."}
          </span>
        </label>
        <div className="text-sm text-[#c5c1b6]">
          مدل APInex
          <div className="mt-2 flex gap-2">
            <input
              className={`${inputClass} mt-0`}
              dir="ltr"
              disabled={providerModel === APINEX_AUTO_MODEL}
              list="apinex-models"
              maxLength={200}
              onChange={(event) => setProviderModel(event.target.value)}
              placeholder="جستجو یا انتخاب مدل..."
              required={providerModel !== APINEX_AUTO_MODEL}
              value={
                providerModel === APINEX_AUTO_MODEL
                  ? "انتخاب خودکار بهترین مدل رایگان"
                  : providerModel
              }
            />
            <button
              className="shrink-0 rounded-xl border border-white/10 px-3 text-xs text-[#d6ad56] disabled:opacity-50"
              disabled={loadingModels || (!hasKey && !apiKey)}
              onClick={() => void refreshModels()}
              type="button"
            >
              {loadingModels ? "..." : "دریافت مدل‌ها"}
            </button>
          </div>
          <datalist id="apinex-models">
            {models.map((item) => <option key={item} value={item} />)}
          </datalist>
          <label className="mt-3 flex items-center gap-2 text-xs text-[#bdb9ad]">
            <input
              checked={providerModel === APINEX_AUTO_MODEL}
              onChange={(event) =>
                setProviderModel(
                  event.target.checked ? APINEX_AUTO_MODEL : DEFAULT_FREE_MODELS[0],
                )
              }
              type="checkbox"
            />
            انتخاب خودکار و جابه‌جایی بین مدل‌های رایگان
          </label>
          <input name="platform_ai_model" type="hidden" value={providerModel} />
        </div>
        <label className="flex items-end gap-3 pb-3 text-sm text-[#c5c1b6]">
          <input defaultChecked={enabled} name="platform_ai_enabled" type="checkbox" />
          فعال برای همه فروشگاه‌ها
        </label>
      </div>
      <label className="mt-4 block text-sm text-[#c5c1b6]">
        نشانی OpenAI-compatible
        <input
          className={inputClass}
          dir="ltr"
          name="platform_ai_base_url"
          onChange={(event) => setProviderUrl(event.target.value)}
          required
          type="url"
          value={providerUrl}
        />
      </label>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="text-sm text-[#c5c1b6]">
          مدل مدیا (تصویر/صوت/ویدیو)
          <input
            className={inputClass}
            dir="ltr"
            list="apinex-models"
            maxLength={200}
            name="platform_ai_media_model"
            onChange={(event) => setMediaModel(event.target.value)}
            placeholder="خالی = مدل گفتگو"
            value={mediaModel}
          />
        </label>
        <label className="text-sm text-[#c5c1b6]">
          مدل سرویس‌های برنامه‌نویسی
          <input
            className={inputClass}
            dir="ltr"
            list="apinex-models"
            maxLength={200}
            name="platform_ai_coding_model"
            onChange={(event) => setCodingModel(event.target.value)}
            placeholder="خالی = مدل گفتگو"
            value={codingModel}
          />
        </label>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button className={buttonClass} disabled={pending} type="submit">
          {pending ? "در حال ذخیره..." : "ذخیره تنظیمات سراسری"}
        </button>
        <button
          className="h-11 rounded-xl border border-[#d6ad56]/30 px-4 text-sm text-[#e2c16d] disabled:opacity-50"
          disabled={pinging || (!hasKey && !apiKey)}
          onClick={() => void ping()}
          type="button"
        >
          {pinging ? "در حال آزمون..." : "آزمون اتصال APInex"}
        </button>
      </div>
      {state.error || state.success ? (
        <p
          className={`mt-4 text-sm ${state.error ? "text-red-300" : "text-emerald-300"}`}
          role={state.error ? "alert" : "status"}
        >
          {state.error ?? state.success}
        </p>
      ) : null}
      {pingResult ? (
        <p
          className={`mt-3 text-sm ${pingResult.ok ? "text-emerald-300" : "text-red-300"}`}
          role={pingResult.ok ? "status" : "alert"}
        >
          {pingResult.message}
        </p>
      ) : null}
      <p className="mt-4 text-xs leading-5 text-[#8f8c81]">
        این اتصال برای همه فروشگاه‌ها مشترک است. در حالت خودکار، اگر مدل فعلی
        به سقف رایگان، نبود موجودی یا خطای موقت برخورد کند، سامانه مدل رایگان
        بعدی را بدون نیاز به تنظیم دستی امتحان می‌کند.
      </p>
      <p className="mt-2 text-xs leading-5 text-[#8f8c81]">
        مدل مدیا و برنامه‌نویسی در همین کلید سراسری ذخیره می‌شوند؛ خالی گذاشتن هرکدام یعنی استفاده از مدل گفتگو. خودِ دستیار مستر فقط مدیریت فروشگاه‌ها را انجام می‌دهد و قابلیت کدنویسی به آن داده نمی‌شود. پشتیبانی واقعی از هر قالب به قابلیت API و مدل انتخاب‌شده وابسته است.
      </p>
    </form>
  );
}

const inputClass =
  "mt-2 h-11 w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 text-sm text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60";
const buttonClass =
  "h-11 rounded-xl bg-[#d6ad56] px-4 text-sm font-semibold text-[#211a0d] disabled:opacity-60";
