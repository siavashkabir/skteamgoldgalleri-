"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { buildThemePreviewVars, summarizeThemeChanges } from "@/lib/theme-assistant";
import { findContrastIssues } from "@/lib/theme-contrast";
import { isThemeColor, type ThemeSettings } from "@/lib/theme-settings";
import { saveTenantThemeFromAssistant } from "@/app/master-admin/theme-assistant-actions";

type TenantOption = {
  id: string;
  name: string;
  theme: ThemeSettings;
  aiPersonaMode?: "site" | "secretary" | "general";
  aiAllowedTopics?: string;
  aiCustomPrompt?: string;
  selectedModel?: string;
  selectedProvider?: string;
  autoUpdateModels?: boolean;
};

type ChatEntry = {
  id: string;
  role: "user" | "assistant";
  text: string;
  changes?: string[];
  files?: Array<{ name: string; url: string; type: string }>;
};

const SURFACE = "rounded-2xl border border-white/[0.08] bg-[#151514] p-4 sm:p-5";
const INPUT = "rounded-lg border border-white/10 bg-[#10100f] px-3 py-2 text-base outline-none focus:border-[#d6ad56]/50";

const PERSONA_MODES = [
  { value: "site", label: "دستیار تخصصی سایت", description: "پاسخ‌ها بر پایه محصولات و اطلاعات همان فروشگاه" },
  { value: "secretary", label: "منشی فروشگاه", description: "برای هماهنگی سفارش و درخواست تماس" },
  { value: "general", label: "پاسخ‌گویی عمومی", description: "فقط موضوعات مجاز را پاسخ می‌دهد" },
] as const;

const PROVIDER_DEFAULTS: Record<string, { label: string; baseUrl: string; model: string }> = {
  groq: {
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "llama-3.3-70b-versatile",
  },
  mistral: {
    label: "Mistral",
    baseUrl: "https://api.mistral.ai/v1",
    model: "mistral-small-latest",
  },
  openrouter: {
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openai/gpt-4o-mini",
  },
  custom: {
    label: "API سازگار با OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
};

type Provider = keyof typeof PROVIDER_DEFAULTS;

export default function AiSettingsPanel({ tenants }: { tenants: TenantOption[] }) {
  const [tenantId, setTenantId] = useState(tenants[0]?.id ?? "");
  const selected = tenants.find((t) => t.id === tenantId) ?? tenants[0] ?? null;

  const [personaMode, setPersonaMode] = useState<"site" | "secretary" | "general">(selected?.aiPersonaMode ?? "site");
  const [allowedTopics, setAllowedTopics] = useState(selected?.aiAllowedTopics ?? "");
  const [customPrompt, setCustomPrompt] = useState(selected?.aiCustomPrompt ?? "");
  const [savingPersona, setSavingPersona] = useState(false);
  const [personaNotice, setPersonaNotice] = useState<string | null>(null);
  const [personaError, setPersonaError] = useState<string | null>(null);

  const [selectedModel, setSelectedModel] = useState<string>(selected?.selectedModel ?? PROVIDER_DEFAULTS.groq.model);
  const [selectedProvider, setSelectedProvider] = useState<string>(selected?.selectedProvider ?? "groq");
  const [autoUpdateModels, setAutoUpdateModels] = useState<boolean>(selected?.autoUpdateModels ?? false);
  const [modelsRefreshInterval, setModelsRefreshInterval] = useState<NodeJS.Timeout | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [meta, setMeta] = useState<string | null>(null);
  const chatRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadedFiles, setUploadedFiles] = useState<Array<{ name: string; url: string; type: string }>>([]);

  useEffect(() => {
    if (!selected) return;
    setPersonaMode(selected.aiPersonaMode ?? "site");
    setAllowedTopics(selected.aiAllowedTopics ?? "");
    setCustomPrompt(selected.aiCustomPrompt ?? "");
    setSelectedModel(selected.selectedModel ?? PROVIDER_DEFAULTS.groq.model);
    setSelectedProvider(selected.selectedProvider ?? "groq");
    setAutoUpdateModels(selected.autoUpdateModels ?? false);
    setEntries([]);
    setInput("");
    setError(null);
    setNotice(null);
    setMeta(null);
    setUploadedFiles([]);
  }, [selected?.id]);

  useEffect(() => {
    const node = chatRef.current;
    if (node) {
      node.parentElement?.clientTop;
      node.scrollTop = node.scrollHeight;
    }
  }, [entries, busy]);

  useEffect(() => {
    if (!selected || !autoUpdateModels) return;
    const interval = setInterval(async () => {
      try {
        await refreshModels();
      } catch (err) {
        console.error("Auto-refresh error:", err);
      }
    }, 8 * 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, [selected, autoUpdateModels]);

  const savePersona = useCallback(async () => {
    if (!tenantId || savingPersona) return;
    setSavingPersona(true);
    setPersonaError(null);
    setPersonaNotice(null);
    try {
      const response = await fetch("/api/master/ai/persona", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          mode: personaMode,
          allowedTopics: allowedTopics.trim(),
          customPrompt: customPrompt.trim(),
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error ?? "ذخیره تنظیمات انجام نشد.");
      setPersonaNotice("تنظیمات شخصیت هوش مصنوعی ذخیره شد.");
    } catch (caught) {
      setPersonaError(caught instanceof Error ? caught.message : "ذخیره انجام نشد.");
    } finally {
      setSavingPersona(false);
    }
  }, [tenantId, personaMode, allowedTopics, customPrompt, savingPersona]);

  const refreshModels = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const response = await fetch("/api/master/ai/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          forceRefresh: true,
        }),
      });
      const data = (await response.json()) as { providers: Provider[]; error?: string };
      if (data.error) throw new Error(data.error);
      await fetch("/api/master/ai/update-models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          models: data.providers,
        }),
      });
      setIsRefreshing(false);
      setAutoUpdateModels(true);
      setModelNotice("مدول‌ها با موفقیت بروز شد.");
    } catch (caught) {
      setIsRefreshing(false);
      setError(caught instanceof Error ? caught.message : "بازتاب مدل‌ها_FAILED.");
    }
  }, [tenantId]);

  const [modelNotice, setModelNotice] = useState<string | null>(null);

  const handleFileUpload = useCallback(async (files: FileList | null) => {
    if (!files || !files.length) return;
    const newFiles: Array<{ name: string; url: string; type: string }> = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.size > 5 * 1024 * 1024) {
        setError("حداکثر حجم فایل ۵ مگابایت است.");
        continue;
      }
      const formData = new FormData();
      formData.append("file", file);
      try {
        const response = await fetch("/api/master/ai/upload", {
          method: "POST",
          body: formData,
        });
        const data = (await response.json()) as { url?: string; error?: string };
        if (!response.ok || !data.url) throw new Error(data.error ?? "آپلود انجام نشد.");
        newFiles.push({ name: file.name, url: data.url, type: file.type });
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "آپلود انجام نشد.");
      }
    }
    setUploadedFiles((current) => [...current, ...newFiles]);
  }, []);

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || !tenantId || busy) return;

    const userEntry: ChatEntry = {
      id: `u-${Date.now()}`,
      role: "user",
      text,
      files: uploadedFiles.length ? [...uploadedFiles] : undefined,
    };
    const historyEntries = [...entries, userEntry];
    setEntries(historyEntries);
    setInput("");
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/master/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          messages: historyEntries.map((entry) => ({
            role: entry.role,
            content: entry.text,
            files: entry.files,
          })),
          persona: {
            mode: personaMode,
            allowedTopics,
            customPrompt,
          },
        }),
      });
      const data = (await response.json()) as {
        reply?: string;
        changes?: string[];
        provider?: string;
        model?: string;
        error?: string;
      };

      if (!response.ok) throw new Error(data.error ?? "دستیار پاسخ معتبری برنگرداند.");

      setMeta(data.provider ? `${data.provider}${data.model ? ` · ${data.model}` : ""}` : null);
      setEntries((current) => [
        ...current,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.reply ?? "پاسخ دریافت شد.",
          changes: data.changes ?? [],
        },
      ]);
      setUploadedFiles([]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "ارتباط با دستیار برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }, [busy, entries, input, tenantId, personaMode, allowedTopics, customPrompt, uploadedFiles]);

  if (!selected) {
    return (
      <section className={SURFACE}>
        <h2 className="text-base font-semibold">هوش مصنوعی</h2>
        <p className="mt-2 text-sm text-[#929085]">برای استفاده ابتدا یک فروشگاه بسازید.</p>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <section className={SURFACE}>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">هوش مصنوعی فروشگاه — شخصیت و سناریو</h2>
            <p className="mt-1 text-xs text-[#858378]">
              تنظیمات شخصیت دستیار هوش مصنوعی برای هر فروشگاه. این تنظیمات فقط از پنل مستر اعمال می‌شود.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs text-[#c5c1b6]">
            فروشگاه
            <select
              className={INPUT}
              onChange={(event) => setTenantId(event.target.value)}
              value={tenantId}
            >
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {personaError ? (
          <p className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-300" role="alert">
            {personaError}
          </p>
        ) : null}
        {personaNotice ? (
          <p className="mb-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-xs text-emerald-300">
            {personaNotice}
          </p>
        ) : null}

        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium text-[#efe9d9]">حالت پاسخ‌گویی</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {PERSONA_MODES.map((mode) => (
                <button
                  key={mode.value}
                  type="button"
                  className={`rounded-xl border p-3 text-right transition ${
                    personaMode === mode.value
                      ? "border-[#d6ad56]/40 bg-[#d6ad56]/[0.08]"
                      : "border-white/[0.07] bg-[#10100f] hover:border-white/15"
                  }`}
                  onClick={() => setPersonaMode(mode.value as typeof personaMode)}
                >
                  <p className="text-sm font-medium text-[#efe9d9]">{mode.label}</p>
                  <p className="mt-1 text-[11px] text-[#8b897f]">{mode.description}</p>
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="text-sm font-medium text-[#efe9d9]">موضوعات مجاز (اختیاری)</span>
            <p className="mt-1 text-[11px] text-[#8b897f]">
              هر خط یک موضوع. مثال: قیمت‌ها، ساعات کاری، محصولات
            </p>
            <textarea
              className={`${INPUT} mt-2 min-h-[4rem] w-full leading-7 text-base`}
              onChange={(event) => setAllowedTopics(event.target.value)}
              placeholder={"قیمت‌ها\nساعات کاری\nمحصولات"}
              value={allowedTopics}
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium text-[#efe9d9]">دستورالعمل اختصاصی (اختیاری)</span>
            <p className="mt-1 text-[11px] text-[#8b897f]">
              دستورالعمل‌های اضافی برای هوش مصنوعی این فروشگاه. مثال: "همیشه به مشتری‌ها بگو منتظر تماس ما باشند"
            </p>
            <textarea
              className={`${INPUT} mt-2 min-h-[6rem] w-full leading-7 text-base`}
              onChange={(event) => setCustomPrompt(event.target.value)}
              placeholder="دستورالعمل اختصاصی..."
              value={customPrompt}
            />
          </label>

          <button
            className="rounded-lg bg-[#d6ad56] px-4 py-2 text-sm font-semibold text-[#141310] disabled:opacity-50"
            disabled={savingPersona}
            onClick={() => void savePersona()}
            type="button"
          >
            {savingPersona ? "در حال ذخیره…" : "تأیید و ذخیره شخصیت"}
          </button>
        </div>
      </section>

      <section className={SURFACE}>
        <div className="mb-4 flex flex-col items-start gap-4">
          <div>
            <h2 className="text-base font-semibold">مدلهای هوش مصنوعی — انتخاب و بروزرسانی</h2>
            <p className="mt-1 text-xs text-[#858378]">
              مدل فعال کنونی و تنظیمات بروزرسانی خودکار هر ۸ ساعت.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            {Object.entries(PROVIDER_DEFAULTS).map(([key, config]) => (
              <div
                key={key}
                className={
                  `rounded-xl border p-3 transition ${selectedProvider === key
                    ? "border-[#d6ad56] bg-[#d6ad56]/[0.08]"
                    : "border-white/[0.05] bg-[#10100f] hover:border-white/15"}`
                }
                onClick={() => setSelectedProvider(key)}
              >
                <p className="text-xs font-medium text-[#efe9d9]">{config.label}</p>
                <p className="mt-1 text-[10px] text-[#8b897f]">{config.model}</p>
                <p className="mt-1 text-[10px] text-[#6b6a60]">{key.toUpperCase()}</p>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <label className="block">
              <span className="text-sm font-medium text-[#efe9d9]">مدل انتخاب شده</span>
              <select
                className={`${INPUT} mt-1 w-full`}
                onChange={(event) => setSelectedModel(event.target.value)}
                value={selectedModel}
              >
                {PROVIDER_DEFAULTS[selectedProvider].model !== selectedModel ? (
                  <option value="" disabled>--- Models available for {PROVIDER_DEFAULTS[selectedProvider].label} ---</option>
                ) : null}
                {Object.entries(PROVIDER_DEFAULTS).map(([key, config]) => (
                  <option key={key} value={config.model}>
                    {config.model}
                  </option>
                ))}
                {selectedProvider === "custom" && (
                  <option value="custom" disabled>Custom model...</option>
                )}
              </select>
            </label>

            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="autoUpdateModels"
                checked={autoUpdateModels}
                onChange={(e) => setAutoUpdateModels(e.target.checked)}
                className="rounded border whitespace-nowrap accent-color-[#d6ad56] cursor-pointer"
              />
              <label htmlFor="autoUpdateModels" className="text-sm text-[#c5c1b6]">
                بروزرسانی خودکار هر ۸ ساعت
                <span className="ml-2 text-[10px] text-[#6b6a60]">(حداقل ۸ ساعت)</span>
              </label>
            </div>

            <button
              onClick={() => refreshModels()}
              className={
                `rounded-lg border border-white/10 px-3 py-2 text-xs text-[#c5c1b6] hover:bg-white/[0.04] disabled:${!isRefreshing ? 'opacity-50' : ''}`
              }
              disabled={isRefreshing}
            >
              {isRefreshing ? "در حال بازتاب..." : "بازتاب مدل‌ها"}
            </button>
            {isRefreshing && (
              <p className="mt-2 text-[10px] text-[#6b6a60]">در حال ارتباط با سرویس‌های هوش مصنوعی...</p>
            )}
          </div>

          {isRefreshing && (
            <p className="mt-2 text-[10px] text-[#6b6a60]">در حال ارتباط با سرویس‌های هوش مصنوعی...</p>
          )}
          {modelNotice && (
            <p className="mt-2 text-[11px] text-emerald-400">{modelNotice}</p>
          )}
        </div>
      </section>

      <section className={SURFACE}>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">چت با هوش مصنوعی — دستور و پیش‌نمایش</h2>
            <p className="mt-1 text-xs text-[#858378]">
              دستور بدهید، پیش‌نمایش تغییرات را ببینید و با تأیید، تغییرات را اعمال کنید. می‌توانید فایل و عکس هم ارسال کنید.
            </p>
          </div>
          {meta ? <span className="text-[10px] text-[#77766e]">{meta}</span> : null}
        </div>

        <div className="flex min-h-[20rem] flex-col rounded-xl border border-white/[0.07] bg-[#10100f] p-3">
          <div className="mb-2 flex-1 space-y-2 overflow-y-auto pr-1" ref={chatRef}>
            {entries.length === 0 ? (
              <p className="rounded-lg bg-white/[0.03] p-3 text-base leading-7 text-[#9c9a90]">
                نمونه: «تم سبز زمردی با متن کرم بساز»، «پس‌زمینه را تیره‌تر کن»، «رنگ تاکیدی را نقره‌ای کن»، «چیدمان منو را تغییر بده».
              </p>
            ) : (
              entries.map((entry) => (
                <div
                  className={
                    entry.role === "user"
                      ? "ml-6 rounded-lg bg-[#d6ad56]/[0.12] p-3 text-base leading-7 text-[#f0e7cf]"
                      : "mr-6 rounded-lg bg-white/[0.04] p-3 text-base leading-7 text-[#d8d4c8]"
                  }
                  key={entry.id}
                >
                  <p>{entry.text}</p>
                  {entry.files && entry.files.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {entry.files.map((file) => (
                        <span
                          key={file.url}
                          className="rounded-lg border border-white/10 bg-[#151514] px-2 py-1 text-[11px] text-[#c5c1b6]"
                        >
                          📎 {file.name}
                        </span>
                      ))}
                    </div>
                  ) : null}
                  {entry.changes && entry.changes.length > 0 ? (
                    <ul className="mt-2 space-y-1 text-xs text-[#9c9a90]">
                      {entry.changes.map((change) => (
                        <li key={change}>• {change}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))
            )}
          </div>

          {uploadedFiles.length > 0 ? (
            <div className="mb-2 flex flex-wrap gap-2">
              {uploadedFiles.map((file) => (
                <span
                  key={file.url}
                  className="flex items-center gap-1 rounded-lg border border-[#d6ad56]/20 bg-[#d6ad56]/[0.06] px-2 py-1 text-[11px] text-[#ded3b4]"
                >
                  📎 {file.name}
                  <button
                    className="text-[#858378] hover:text-red-300"
                    onClick={() => setUploadedFiles((current) => current.filter((f) => f.url !== file.url))}
                    type="button"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          {error ? (
            <p className="mb-2 rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-300" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="mb-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-xs text-emerald-300">
              {notice}
            </p>
          ) : null}

          <form
            className="mt-2 flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/*,.pdf,.txt,.json,.csv"
              className="hidden"
              onChange={(event) => void handleFileUpload(event.target.files)}
            />
            <button
              className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#c5c1b6] hover:bg-white/[0.04]"
              onClick={() => fileInputRef.current?.click()}
              type="button"
            >
              📎
            </button>
            <textarea
              className="min-h-[2.75rem] flex-1 resize-y rounded-lg border border-white/10 bg-[#151514] px-3 py-2 text-base leading-7 outline-none focus:border-[#d6ad56]/50 disabled:opacity-60"
              disabled={busy}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send();
                }
              }}
              placeholder="دستور یا سؤال خود را بنویسید… (Enter برای ارسال)"
              rows={2}
              value={input}
            />
            <button
              className="rounded-lg bg-[#d6ad56] px-4 py-2 text-xs font-semibold text-[#141310] disabled:opacity-50"
              disabled={busy || !input.trim()}
              type="submit"
            >
              {busy ? "در حال ساخت…" : "ارسال"}
            </button>
          </form>

          {entries.length > 0 ? (
            <button
              className="mt-2 self-start text-[11px] text-[#858378] underline-offset-4 hover:underline"
              onClick={() => setEntries([])}
              type="button"
            >
              پاک کردن گفتگو
            </button>
          ) : null}
        </div>
      </section>
    </div>
  );
}
