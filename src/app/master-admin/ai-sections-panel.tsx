"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type TenantOption = { id: string; name: string };
type SectionDef = { id: string; label: string; hint: string };
type ProviderInfo = {
  id: string;
  label: string;
  model: string;
  enabled: boolean;
  hasKey: boolean;
};
type Setting = { section: string; provider: string; model: string; updatedAt: string | null };
type ModelInfo = { id: string; label: string; ownedBy: string | null };

type SettingsResponse = {
  sections: SectionDef[];
  settings: Setting[];
  providers: ProviderInfo[];
  error?: string;
};

const SURFACE = "rounded-2xl border border-white/[0.08] bg-[#151514] p-4 sm:p-5";
const INPUT =
  "rounded-lg border border-white/10 bg-[#10100f] px-3 py-2 text-sm outline-none focus:border-[#d6ad56]/50";
const TO_SECTION = ["article", "reel", "product", "seo"] as const;

export default function AiSectionsPanel({ tenants }: { tenants: TenantOption[] }) {
  const [tenantId, setTenantId] = useState(tenants[0]?.id ?? "");
  const [sections, setSections] = useState<SectionDef[]>([]);
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [settings, setSettings] = useState<Record<string, Setting>>({});
  const [drafts, setDrafts] = useState<Record<string, { provider: string; model: string }>>({});
  const [models, setModels] = useState<Record<string, ModelInfo[]>>({});
  const [modelWarning, setModelWarning] = useState<Record<string, string>>({});
  const [loadingModels, setLoadingModels] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(false);
  const [savingSection, setSavingSection] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [contentSection, setContentSection] = useState<string>("article");
  const [brief, setBrief] = useState("");
  const [tone, setTone] = useState("");
  const [keywords, setKeywords] = useState("");
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [resultMeta, setResultMeta] = useState<string | null>(null);

  const loadSettings = useCallback(async (id: string) => {
    if (!id) return;
    setLoading(true);
    setError(null);
    setModels({});
    setModelWarning({});
    try {
      const response = await fetch(`/api/master/ai/sections?tenantId=${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      const data = (await response.json()) as SettingsResponse;
      if (!response.ok) throw new Error(data.error ?? "خواندن تنظیمات انجام نشد.");

      setSections(data.sections);
      setProviders(data.providers);

      const map: Record<string, Setting> = {};
      for (const item of data.settings) map[item.section] = item;
      setSettings(map);

      const nextDrafts: Record<string, { provider: string; model: string }> = {};
      const firstReady = data.providers.find((provider) => provider.hasKey);
      for (const section of data.sections) {
        const current = map[section.id];
        nextDrafts[section.id] = {
          provider: current?.provider ?? firstReady?.id ?? data.providers[0]?.id ?? "groq",
          model: current?.model ?? firstReady?.model ?? "",
        };
      }
      setDrafts(nextDrafts);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "خواندن تنظیمات انجام نشد.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings(tenantId);
  }, [loadSettings, tenantId]);

  const fetchModels = useCallback(
    async (provider: string) => {
      if (!tenantId || !provider) return;
      setLoadingModels((current) => ({ ...current, [provider]: true }));
      try {
        const response = await fetch("/api/master/ai/models", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tenantId, provider }),
        });
        const data = (await response.json()) as {
          models?: ModelInfo[];
          warning?: string;
          error?: string;
        };
        if (!response.ok) throw new Error(data.error ?? "دریافت مدل‌ها انجام نشد.");
        setModels((current) => ({ ...current, [provider]: data.models ?? [] }));
        setModelWarning((current) => ({ ...current, [provider]: data.warning ?? "" }));
      } catch (caught) {
        setModelWarning((current) => ({
          ...current,
          [provider]: caught instanceof Error ? caught.message : "دریافت مدل‌ها انجام نشد.",
        }));
      } finally {
        setLoadingModels((current) => ({ ...current, [provider]: false }));
      }
    },
    [tenantId],
  );

  const save = useCallback(
    async (section: string) => {
      const draft = drafts[section];
      if (!tenantId || !draft?.model.trim()) return;
      setSavingSection(section);
      setError(null);
      setNotice(null);
      try {
        const response = await fetch("/api/master/ai/sections", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenantId,
            section,
            provider: draft.provider,
            model: draft.model.trim(),
          }),
        });
        const data = (await response.json()) as { error?: string };
        if (!response.ok) throw new Error(data.error ?? "ذخیره انجام نشد.");
        setSettings((current) => ({
          ...current,
          [section]: {
            section,
            provider: draft.provider,
            model: draft.model.trim(),
            updatedAt: new Date().toISOString(),
          },
        }));
        setNotice("مدل این بخش ذخیره شد.");
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "ذخیره انجام نشد.");
      } finally {
        setSavingSection(null);
      }
    },
    [drafts, tenantId],
  );

  const generate = useCallback(async () => {
    if (!tenantId || !brief.trim() || generating) return;
    setGenerating(true);
    setError(null);
    setResult(null);
    setResultMeta(null);
    try {
      const response = await fetch("/api/master/ai/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          section: contentSection,
          brief: brief.trim(),
          tone: tone.trim(),
          keywords: keywords.trim(),
        }),
      });
      const data = (await response.json()) as {
        content?: string;
        provider?: string;
        model?: string;
        source?: string;
        error?: string;
      };
      if (!response.ok || !data.content) throw new Error(data.error ?? "تولید محتوا انجام نشد.");
      setResult(data.content);
      setResultMeta(
        `${data.provider ?? "-"}${data.model ? ` · ${data.model}` : ""}${
          data.source === "fallback" ? " (مدل جایگزین)" : ""
        }`,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "تولید محتوا انجام نشد.");
    } finally {
      setGenerating(false);
    }
  }, [brief, contentSection, generating, keywords, tenantId, tone]);

  const readyProviders = useMemo(() => providers.filter((provider) => provider.hasKey), [providers]);
  const contentSections = useMemo(
    () => sections.filter((section) => TO_SECTION.includes(section.id as (typeof TO_SECTION)[number])),
    [sections],
  );

  if (!tenants.length) {
    return (
      <section className={SURFACE}>
        <p className="text-sm text-[#929085]">ابتدا یک فروشگاه بسازید.</p>
      </section>
    );
  }

  return (
    <div className="space-y-5">
      <section className={SURFACE}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm text-[#d6d2c6]">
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
          <p className="text-xs text-[#8b897f]">
            {readyProviders.length
              ? `${readyProviders.length} ارائه‌دهنده با کلید فعال`
              : "هیچ ارائه‌دهنده‌ای کلید فعال ندارد؛ ابتدا در تنظیمات هوش مصنوعی کلید بگذارید."}
          </p>
        </div>

        {error ? (
          <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-sm text-red-300" role="alert">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-sm text-emerald-300">
            {notice}
          </p>
        ) : null}

        <div className="mt-4 space-y-3">
          {loading ? <p className="text-sm text-[#929085]">در حال خواندن تنظیمات…</p> : null}

          {sections.map((section) => {
            const draft = drafts[section.id] ?? { provider: "groq", model: "" };
            const list = models[draft.provider] ?? [];
            const saved = settings[section.id];
            return (
              <div
                className="rounded-xl border border-white/[0.07] bg-[#10100f] p-3"
                key={section.id}
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#efe9d9]">{section.label}</p>
                    <p className="text-xs text-[#8b897f]">{section.hint}</p>
                  </div>
                  <p className="text-[11px] text-[#77766e]">
                    {saved ? `فعلی: ${saved.model}` : "هنوز مدلی انتخاب نشده — از زنجیرهٔ پیش‌فرض استفاده می‌شود"}
                  </p>
                </div>

                <div className="mt-3 grid gap-2 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto]">
                  <select
                    className={INPUT}
                    onChange={(event) => {
                      const provider = event.target.value;
                      setDrafts((current) => ({
                        ...current,
                        [section.id]: { provider, model: current[section.id]?.model ?? "" },
                      }));
                      if (!models[provider]) void fetchModels(provider);
                    }}
                    value={draft.provider}
                  >
                    {providers.map((provider) => (
                      <option key={provider.id} value={provider.id}>
                        {provider.label}
                        {provider.hasKey ? "" : " (بدون کلید)"}
                      </option>
                    ))}
                  </select>

                  <input
                    className={INPUT}
                    list={`models-${section.id}`}
                    onChange={(event) =>
                      setDrafts((current) => ({
                        ...current,
                        [section.id]: { ...current[section.id], model: event.target.value },
                      }))
                    }
                    placeholder="نام مدل را جست‌وجو کنید یا انتخاب کنید"
                    value={draft.model}
                  />
                  <datalist id={`models-${section.id}`}>
                    {list.map((model) => (
                      <option key={model.id} value={model.id}>
                        {model.label}
                      </option>
                    ))}
                  </datalist>

                  <div className="flex gap-2">
                    <button
                      className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#c5c1b6] disabled:opacity-50"
                      disabled={loadingModels[draft.provider]}
                      onClick={() => void fetchModels(draft.provider)}
                      type="button"
                    >
                      {loadingModels[draft.provider] ? "…" : "دریافت مدل‌ها"}
                    </button>
                    <button
                      className="rounded-lg bg-[#d6ad56] px-3 py-2 text-xs font-semibold text-[#141310] disabled:opacity-50"
                      disabled={savingSection === section.id || !draft.model.trim()}
                      onClick={() => void save(section.id)}
                      type="button"
                    >
                      {savingSection === section.id ? "…" : "ذخیره"}
                    </button>
                  </div>
                </div>

                <p className="mt-2 text-[11px] text-[#77766e]">
                  {list.length ? `${list.length} مدل در فهرست` : "برای دیدن فهرست زنده، «دریافت مدل‌ها» را بزنید."}
                  {modelWarning[draft.provider] ? ` — ${modelWarning[draft.provider]}` : ""}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section className={SURFACE}>
        <h2 className="text-base font-semibold text-[#efe9d9]">تولید محتوای مقاله و ریلز</h2>
        <p className="mt-1 text-xs text-[#8b897f]">
          محتوا با مدل ارشد همان بخش ساخته می‌شود. نتیجه را می‌توانید کپی و در ویرایشگر مقاله یا
          ریلز فروشگاه استفاده کنید.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-[#c5c1b6]">
            بخش
            <select
              className={`${INPUT} mt-1 w-full`}
              onChange={(event) => setContentSection(event.target.value)}
              value={contentSection}
            >
              {(contentSections.length ? contentSections : sections).map((section) => (
                <option key={section.id} value={section.id}>
                  {section.label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[#c5c1b6]">
            لحن (اختیاری)
            <input
              className={`${INPUT} mt-1 w-full`}
              onChange={(event) => setTone(event.target.value)}
              placeholder="مثال: صمیمی و کوتاه"
              value={tone}
            />
          </label>
        </div>

        <label className="mt-3 block text-xs text-[#c5c1b6]">
          موضوع یا خلاصهٔ درخواست
          <textarea
            className={`${INPUT} mt-1 min-h-[6rem] w-full leading-7`}
            maxLength={4000}
            onChange={(event) => setBrief(event.target.value)}
            placeholder="مثال: ریلز معرفی انگشتر نقره با نگین فیروزه، مخاطب خانم‌های ۲۵ تا ۴۰ سال"
            value={brief}
          />
        </label>

        <label className="mt-3 block text-xs text-[#c5c1b6]">
          کلیدواژه‌ها (اختیاری)
          <input
            className={`${INPUT} mt-1 w-full`}
            onChange={(event) => setKeywords(event.target.value)}
            placeholder="مثال: انگشتر نقره، فیروزه، هدیه"
            value={keywords}
          />
        </label>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            className="rounded-lg bg-[#d6ad56] px-4 py-2 text-sm font-semibold text-[#141310] disabled:opacity-50"
            disabled={generating || !brief.trim()}
            onClick={() => void generate()}
            type="button"
          >
            {generating ? "در حال تولید…" : "تولید محتوا"}
          </button>
          {resultMeta ? <span className="text-[11px] text-[#8b897f]">{resultMeta}</span> : null}
        </div>

        {result ? (
          <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#10100f] p-3">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-xs text-[#8b897f]">خروجی</p>
              <button
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-[#c5c1b6] hover:bg-white/[0.04]"
                onClick={() => {
                  void navigator.clipboard?.writeText(result);
                  setNotice("محتوا در حافظه کپی شد.");
                }}
                type="button"
              >
                کپی
              </button>
            </div>
            <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words text-sm leading-7 text-[#e8e3d6]">
              {result}
            </pre>
          </div>
        ) : null}
      </section>
    </div>
  );
}
