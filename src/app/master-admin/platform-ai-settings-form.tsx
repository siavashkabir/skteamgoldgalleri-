"use client";

import { useActionState, useEffect, useState } from "react";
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
type ModelScope = "all" | "free" | "paid";

export default function PlatformAiSettingsForm({
  enabled,
  hasKey,
  baseUrl,
  model,
  mediaModel: initialMediaModel,
  codingModel: initialCodingModel,
  backupKeyCount = 0,
}: {
  enabled: boolean;
  hasKey: boolean;
  baseUrl: string;
  model: string;
  mediaModel: string;
  codingModel: string;
  backupKeyCount?: number;
}) {
  const [state, action, pending] = useActionState(savePlatformAiSettings, {});
  const [apiKey, setApiKey] = useState("");
  const [providerUrl, setProviderUrl] = useState(baseUrl);
  const [providerModel, setProviderModel] = useState(model);
  const [mediaModel, setMediaModel] = useState(initialMediaModel);
  const [codingModel, setCodingModel] = useState(initialCodingModel);
  const [models, setModels] = useState(DEFAULT_FREE_MODELS);
  const [mediaCatalogModels, setMediaCatalogModels] = useState<string[]>([]);
  const [codingCatalogModels, setCodingCatalogModels] = useState<string[]>([]);
  const [freeModels, setFreeModels] = useState(DEFAULT_FREE_MODELS);
  const [chatScope, setChatScope] = useState<ModelScope>(model === APINEX_AUTO_MODEL ? "free" : "all");
  const [mediaScope, setMediaScope] = useState<ModelScope>(model === APINEX_AUTO_MODEL ? "free" : "all");
  const [codingScope, setCodingScope] = useState<ModelScope>(model === APINEX_AUTO_MODEL ? "free" : "all");
  const [chatSearch, setChatSearch] = useState("");
  const [mediaSearch, setMediaSearch] = useState("");
  const [codingSearch, setCodingSearch] = useState("");
  const [recommendedFreeMediaModel, setRecommendedFreeMediaModel] = useState("");
  const [recommendedFreeCodingModel, setRecommendedFreeCodingModel] = useState("");
  const [loadingModels, setLoadingModels] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [pingResult, setPingResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  function visibleModelsFor(source: string[], query: string, scope: ModelScope) {
    return source.filter((item) =>
      (scope === "all" || (scope === "free" ? freeModels.includes(item) : !freeModels.includes(item))) &&
      item.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
    );
  }
  const chatModels = visibleModelsFor(models, chatSearch, chatScope);
  const mediaSource = mediaCatalogModels.length ? mediaCatalogModels : models;
  const codingSource = codingCatalogModels.length ? codingCatalogModels : models;
  const mediaModels = visibleModelsFor(mediaSource, mediaSearch, mediaScope);
  const codingModels = visibleModelsFor(codingSource, codingSearch, codingScope);

  useEffect(() => {
    if (!hasKey) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setLoadingModels(true);
      void listPlatformAiModels({ apiKey: "", baseUrl })
        .then((result) => {
          if (!active) return;
          if (!result.models.length) {
            setPingResult({ ok: false, message: result.error ?? "مدلی از کاتالوگ دریافت نشد." });
            return;
          }
          setModels(result.models);
          setMediaCatalogModels(result.mediaModels ?? []);
          setCodingCatalogModels(result.codingModels ?? []);
          const availableFreeModels = result.freeModels?.length ? result.freeModels : result.models.filter((item) => item.startsWith("free/"));
          setFreeModels(availableFreeModels);
          setRecommendedFreeMediaModel(result.recommendedFreeMediaModel ?? "");
          setRecommendedFreeCodingModel(result.recommendedFreeCodingModel ?? "");
          const fallback = model !== APINEX_AUTO_MODEL && result.models.includes(model)
            ? model
            : result.models[0];
          setMediaModel((current) => model === APINEX_AUTO_MODEL
            ? result.recommendedFreeMediaModel || availableFreeModels[0] || current
            : current || result.recommendedMediaModel || fallback);
          setCodingModel((current) => model === APINEX_AUTO_MODEL
            ? result.recommendedFreeCodingModel || availableFreeModels[0] || current
            : current || result.recommendedCodingModel || fallback);
          setPingResult({ ok: true, message: `${result.models.length} مدل از کاتالوگ APInex بارگذاری شد.` });
        })
        .catch(() => {
          if (active) setPingResult({ ok: false, message: "بارگذاری خودکار مدل‌ها ناموفق بود؛ دکمهٔ دریافت مدل‌ها را بزن." });
        })
        .finally(() => {
          if (active) setLoadingModels(false);
        });
    }, 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [baseUrl, hasKey, model]);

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
        setMediaCatalogModels(result.mediaModels ?? []);
        setCodingCatalogModels(result.codingModels ?? []);
        const availableFreeModels = result.freeModels?.length ? result.freeModels : result.models.filter((item) => item.startsWith("free/"));
        setFreeModels(availableFreeModels);
        setRecommendedFreeMediaModel(result.recommendedFreeMediaModel ?? "");
        setRecommendedFreeCodingModel(result.recommendedFreeCodingModel ?? "");
        const fallback = providerModel !== APINEX_AUTO_MODEL && result.models.includes(providerModel)
          ? providerModel
          : result.models[0];
        setMediaModel((current) => providerModel === APINEX_AUTO_MODEL
          ? result.recommendedFreeMediaModel || availableFreeModels[0] || current
          : current || result.recommendedMediaModel || fallback);
        setCodingModel((current) => providerModel === APINEX_AUTO_MODEL
          ? result.recommendedFreeCodingModel || availableFreeModels[0] || current
          : current || result.recommendedCodingModel || fallback);
        setPingResult({
          ok: true,
          message: `${result.models.length} مدل از کاتالوگ APInex پیدا شد.`,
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
          <ScopeFilter scope={chatScope} onChange={setChatScope} />
          <input aria-label="جستجوی مدل گفتگو" className={`${compactInputClass} min-w-0`} dir="ltr" onChange={(event) => setChatSearch(event.target.value)} placeholder="جستجوی مدل گفتگو…" type="search" value={chatSearch} />
          <div className="mt-2 flex gap-2">
            <select
              className={`${compactSelectClass} mt-0 min-w-0 flex-1`}
              dir="ltr"
              disabled={providerModel === APINEX_AUTO_MODEL}
              onChange={(event) => setProviderModel(event.target.value)}
              required={providerModel !== APINEX_AUTO_MODEL}
              value={providerModel === APINEX_AUTO_MODEL ? "" : providerModel}
            >
              <option value="">— انتخاب مدل گفتگو —</option>
              {providerModel && providerModel !== APINEX_AUTO_MODEL && !chatModels.includes(providerModel) ? <option value={providerModel}>{providerModel} · فعلی</option> : null}
              {chatModels.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <button
              className="shrink-0 rounded-xl border border-white/10 px-3 text-xs text-[#d6ad56] disabled:opacity-50"
              disabled={loadingModels || (!hasKey && !apiKey)}
              onClick={() => void refreshModels()}
              type="button"
            >
              {loadingModels ? "..." : "دریافت مدل‌ها"}
            </button>
          </div>
          <span className="mt-1 block text-[10px] text-white/40">{loadingModels ? "در حال دریافت فهرست…" : `${chatModels.length} نتیجه از ${visibleModelsFor(models, "", chatScope).length} مدل چت.`}</span>
          <label className="mt-3 flex items-center gap-2 text-xs text-[#bdb9ad]">
            <input
              checked={providerModel === APINEX_AUTO_MODEL}
              onChange={(event) => {
                if (event.target.checked) {
                  setChatScope("free");
                  setMediaScope("free");
                  setCodingScope("free");
                  setProviderModel(APINEX_AUTO_MODEL);
                  setMediaModel(recommendedFreeMediaModel || freeModels[0] || "");
                  setCodingModel(recommendedFreeCodingModel || freeModels[0] || "");
                } else {
                  setProviderModel(freeModels[0] ?? models[0] ?? DEFAULT_FREE_MODELS[0]);
                }
              }}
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
        کلیدهای پشتیبان APInex (هر خط یک کلید
        {backupKeyCount ? ` — ${backupKeyCount} کلید ذخیره شده` : ""})
        <textarea
          className={`${inputClass} min-h-20 py-2 font-mono text-xs`}
          dir="ltr"
          maxLength={4000}
          name="platform_ai_backup_keys"
          placeholder="اختیاری: اگر کلید اصلی از کار افتاد یا سهمیه‌اش تمام شد، این کلیدها به ترتیب امتحان می‌شوند"
          rows={2}
        />
        <span className="mt-1 block text-[11px] leading-5 text-[#77766e]">
          کلیدهای پشتیبان فقط برای همان سرویس APInex هستند و در فهرست مدل‌ها هم خوانده می‌شوند.
        </span>
      </label>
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
          <ScopeFilter scope={mediaScope} onChange={setMediaScope} />
          <input aria-label="جستجوی مدل مدیا" className={compactInputClass} dir="ltr" onChange={(event) => setMediaSearch(event.target.value)} placeholder="جستجو در مدل‌های مدیا…" type="search" value={mediaSearch} />
          <select
            className={compactSelectClass}
            dir="ltr"
            name="platform_ai_media_model"
            onChange={(event) => setMediaModel(event.target.value)}
            value={mediaModel}
          >
            <option value="">هماهنگ با مدل گفتگو</option>
            {mediaModel && !mediaModels.includes(mediaModel) ? <option value={mediaModel}>{mediaModel} · فعلی</option> : null}
            {mediaModels.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <span className="mt-1 block text-[10px] text-white/40">{mediaModels.length} نتیجه از {visibleModelsFor(mediaSource, "", mediaScope).length} مدل مدیا در این فیلتر</span>
        </label>
        <label className="text-sm text-[#c5c1b6]">
          مدل سرویس‌های برنامه‌نویسی
          <ScopeFilter scope={codingScope} onChange={setCodingScope} />
          <input aria-label="جستجوی مدل برنامه‌نویسی" className={compactInputClass} dir="ltr" onChange={(event) => setCodingSearch(event.target.value)} placeholder="جستجو در مدل‌های برنامه‌نویسی…" type="search" value={codingSearch} />
          <select
            className={compactSelectClass}
            dir="ltr"
            name="platform_ai_coding_model"
            onChange={(event) => setCodingModel(event.target.value)}
            value={codingModel}
          >
            <option value="">هماهنگ با مدل گفتگو</option>
            {codingModel && !codingModels.includes(codingModel) ? <option value={codingModel}>{codingModel} · فعلی</option> : null}
            {codingModels.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <span className="mt-1 block text-[10px] text-white/40">{codingModels.length} نتیجه از {visibleModelsFor(codingSource, "", codingScope).length} مدل برنامه‌نویسی در این فیلتر</span>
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
        مدل مدیا و برنامه‌نویسی در همین کلید سراسری ذخیره می‌شوند؛ «هماهنگ با مدل گفتگو» از مدل گفتگو استفاده می‌کند. هنگام بارگذاری کاتالوگ، مدل بینایی برای مدیا و مدل ابزارپذیر برای برنامه‌نویسی به‌صورت پیشنهادی انتخاب می‌شود و قابل تغییر است. خودِ دستیار مستر فقط مدیریت فروشگاه‌ها را انجام می‌دهد و قابلیت کدنویسی به آن داده نمی‌شود. پشتیبانی واقعی از هر قالب به قابلیت API و مدل انتخاب‌شده وابسته است.
      </p>
    </form>
  );
}

const inputClass =
  "mt-2 h-11 w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 text-sm text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60";
const compactInputClass =
  "mt-2 h-9 w-full rounded-lg border border-white/[0.09] bg-[#10100f] px-2.5 text-xs text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60";
const compactSelectClass =
  "mt-2 h-9 w-full rounded-lg border border-white/[0.09] bg-[#10100f] px-2.5 text-xs text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60 [&>option]:text-xs";
const buttonClass =
  "h-11 rounded-xl bg-[#d6ad56] px-4 text-sm font-semibold text-[#211a0d] disabled:opacity-60";

function ScopeFilter({ scope, onChange }: { scope: ModelScope; onChange: (scope: ModelScope) => void }) {
  const choices: Array<[ModelScope, string]> = [["all", "همه"], ["free", "رایگان"], ["paid", "پولی"]];
  return (
    <div className="mt-2 inline-flex rounded-lg border border-white/10 p-0.5" role="group" aria-label="فیلتر قیمت مدل‌ها">
      {choices.map(([value, label]) => (
        <button
          key={value}
          aria-pressed={scope === value}
          className={`rounded-md px-2 py-1 text-[10px] ${scope === value ? "bg-[#d6ad56]/15 text-[#e2c16d]" : "text-[#aaa79b]"}`}
          onClick={() => onChange(value)}
          type="button"
        >
          {label}
        </button>
      ))}
    </div>
  );
}
