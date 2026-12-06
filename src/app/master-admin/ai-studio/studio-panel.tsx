"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AgentConfig } from "@/lib/ai-studio/catalog";
import {
  BTN,
  CARD,
  GHOST,
  INPUT,
  LABEL,
  STATUS_LABEL,
  STATUS_STYLE,
  STUDIO_TABS,
  type ApiPost,
  type StudioState,
  type StudioTabId,
} from "./studio-kit";
import StudioContent from "./studio-content";
import StudioAssets from "./studio-assets";
import StudioReview from "./studio-review";

export default function StudioPanel({ initial }: { initial: StudioState }) {
  const [state, setState] = useState<StudioState>(initial);
  const [tenantId, setTenantId] = useState(initial.tenants[0]?.id ?? "");
  const [tab, setTab] = useState<StudioTabId>("overview");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const tenant = state.tenants.find((item) => item.id === tenantId) ?? state.tenants[0];

  const post: ApiPost = async (body) => {
    setBusy(String(body.action ?? "work"));
    setNotice(null);
    try {
      const response = await fetch("/api/master/ai-studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, tenantId }),
      });
      const data = (await response.json()) as Record<string, unknown>;
      if (!response.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "عملیات انجام نشد.");
      }
      return data;
    } finally {
      setBusy("");
    }
  };

  async function reload(nextTenant = tenantId) {
    setBusy("reload");
    try {
      const response = await fetch(
        `/api/master/ai-studio?tenantId=${encodeURIComponent(nextTenant)}`,
        { cache: "no-store" },
      );
      const data = (await response.json()) as StudioState & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "بارگذاری انجام نشد.");
      setState(data);
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "بارگذاری انجام نشد.",
      });
    } finally {
      setBusy("");
    }
  }

  const onNotice = (text: string) => setNotice({ tone: "ok", text });
  const onError = (error: unknown) =>
    setNotice({
      tone: "error",
      text: error instanceof Error ? error.message : "عملیات انجام نشد.",
    });

  const tabProps = { busy, post, reload: () => reload(), onNotice, onError };
  const previewUrl = `/${tenant?.slug ?? ""}`;
  const previewCss = buildPreviewCss(state.overrides.theme, state.overrides.customCss);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#10100f] text-[#f5f2e9]">
      <div className="mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8">
        <header className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.18em] text-[#77766e]">
              SK TEAM PLATFORM · AI STUDIO
            </p>
            <h1 className="mt-2 text-2xl font-semibold">استودیو هوش مصنوعی</h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-[#929085]">
              تقسیم کار بین دستیارهای متخصص، تولید محتوا، ظاهر، منو، رسانه و کد؛ هر تغییر
              پیش از انتشار نیازمند تأیید شماست و دکمهٔ بازگردانی دارد.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="rounded-xl border border-white/10 bg-[#151514] px-3 py-2.5 text-sm"
              onChange={(event) => {
                setTenantId(event.target.value);
                void reload(event.target.value);
              }}
              value={tenantId}
            >
              {state.tenants.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <button className={GHOST} disabled={busy !== ""} onClick={() => void reload()} type="button">
              {busy === "reload" ? "…" : "به‌روزرسانی"}
            </button>
            <a className={GHOST} href="/master-admin">
              پنل مادر
            </a>
          </div>
        </header>

        {notice ? (
          <div
            className={`mb-4 rounded-xl border px-4 py-3 text-sm ${
              notice.tone === "ok"
                ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-100"
                : "border-red-400/25 bg-red-400/10 text-red-200"
            }`}
            role="status"
          >
            {notice.text}
          </div>
        ) : null}

        <div className="mb-5 flex gap-1.5 overflow-x-auto pb-1">
          {STUDIO_TABS.map((item) => (
            <button
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                tab === item.id
                  ? "bg-[#d6ad56]/15 text-[#e2c16d]"
                  : "text-[#9c9a90] hover:bg-white/[0.05] hover:text-[#f5f2e9]"
              }`}
              key={item.id}
              onClick={() => setTab(item.id)}
              type="button"
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
          <section className="min-w-0">
            {tab === "overview" ? <Overview state={state} setTab={setTab} /> : null}
            {tab === "agents" ? (
              <AgentsTab
                agents={state.agents}
                catalog={state.catalog}
                sections={state.sections}
                busy={busy}
                post={post}
                onNotice={onNotice}
                onError={onError}
                onAgents={(agents) => setState((prev) => ({ ...prev, agents }))}
              />
            ) : null}
            {tab === "keys" || tab === "content" || tab === "appearance" || tab === "menu" ? (
              <StudioContent
                tab={tab}
                state={state}
                tenant={tenant}
                {...tabProps}
              />
            ) : null}
            {tab === "media" || tab === "code" ? (
              <StudioAssets tab={tab} state={state} {...tabProps} />
            ) : null}
            {tab === "changes" || tab === "persona" || tab === "master" || tab === "chat" ? (
              <StudioReview
                tab={tab}
                state={state}
                tenant={tenant}
                tenantId={tenantId}
                {...tabProps}
              />
            ) : null}
          </section>

          <aside className="min-w-0 xl:sticky xl:top-4 xl:self-start">
            <LivePreview css={previewCss} url={previewUrl} />
            <div className="mt-3 rounded-2xl border border-white/[0.07] bg-[#151514] p-4">
              <p className="text-xs font-semibold text-[#e8dfc7]">قواعد ایمنی</p>
              <ul className="mt-2 space-y-1.5 text-[11px] leading-5 text-[#8d8a7e]">
                <li>· هیچ تغییری بدون تأیید شما روی سایت اعمال نمی‌شود.</li>
                <li>· هر تغییر تأییدشده دکمهٔ بازگردانی دارد.</li>
                <li>· داده و فایل‌ها در Supabase خودتان ذخیره می‌شوند.</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function buildPreviewCss(theme: Record<string, string> | undefined, css?: string): string {
  const base = theme ?? {};
  const vars = ["primary", "background", "text", "accent", "card"]
    .filter((key) => typeof base[key] === "string")
    .map((key) => `--color-${key}: ${base[key]} !important;`)
    .join(" ");
  return `.storefront-theme { ${vars} }\n${css ?? ""}`;
}

function LivePreview({ url, css }: { url: string; css: string }) {
  const frameRef = useRef<HTMLIFrameElement | null>(null);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const apply = () => {
      try {
        const doc = frame.contentDocument;
        if (!doc?.head) return;
        let style = doc.getElementById("ai-studio-preview") as HTMLStyleElement | null;
        if (!style) {
          style = doc.createElement("style");
          style.id = "ai-studio-preview";
          doc.head.appendChild(style);
        }
        style.textContent = css;
      } catch {
        // A cross-origin preview cannot be styled from the panel.
      }
    };
    apply();
    frame.addEventListener("load", apply);
    return () => frame.removeEventListener("load", apply);
  }, [css, url]);

  return (
    <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#151514]">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-2.5">
        <p className="text-xs font-semibold text-[#e8dfc7]">پیش‌نمایش زنده</p>
        <span className="text-[10px] text-[#77766e]" dir="ltr">
          {url}
        </span>
      </div>
      <iframe className="h-[420px] w-full bg-white" ref={frameRef} src={url} title="پیش‌نمایش فروشگاه" />
      <p className="border-t border-white/[0.07] px-4 py-2 text-[10px] text-[#77766e]">
        تغییرهای تأییدشده همین‌جا زنده دیده می‌شوند؛ پیش‌نویس‌ها بعد از تأیید اعمال می‌شوند.
      </p>
    </div>
  );
}

function Overview({
  state,
  setTab,
}: {
  state: StudioState;
  setTab: (tab: StudioTabId) => void;
}) {
  const pending = state.changes.filter((change) => change.status === "pending").length;
  const enabled = state.agents.filter((agent) => agent.enabled).length;
  const cards = [
    { label: "دستیار فعال", value: `${enabled} از ${state.agents.length}` },
    { label: "در انتظار تأیید", value: pending },
    { label: "مدل‌های موجود", value: state.catalog.length },
    {
      label: "آخرین به‌روزرسانی مدل‌ها",
      value: state.settings.lastCatalogSync
        ? new Date(state.settings.lastCatalogSync).toLocaleString("fa-IR")
        : "هنوز انجام نشده",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div className={CARD} key={card.label}>
            <p className="text-[11px] text-[#8d8a7e]">{card.label}</p>
            <p className="mt-2 text-lg font-semibold text-[#e8dfc7]">{card.value}</p>
          </div>
        ))}
      </div>

      <div className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">دستیارهای متخصص</p>
            <p className="mt-1 text-xs text-[#8d8a7e]">
              هر بخش یک مدل، یک پرامپت شخصیت و یک شرح وظایف جدا دارد.
            </p>
          </div>
          <button className={GHOST} onClick={() => setTab("agents")} type="button">
            مدیریت دستیارها
          </button>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {state.agents.map((agent) => {
            const section = state.sections.find((item) => item.id === agent.section);
            return (
              <div
                className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#10100f] px-3 py-2.5"
                key={agent.section}
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#e8dfc7]">
                    {section?.label ?? agent.section}
                  </p>
                  <p className="truncate text-[10px] text-[#77766e]" dir="ltr">
                    {agent.provider} · {agent.model || "بدون مدل"}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] ${
                    agent.enabled
                      ? "border-emerald-400/30 text-emerald-200"
                      : "border-white/10 text-[#8d8a7e]"
                  }`}
                >
                  {agent.enabled ? "فعال" : "خاموش"}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className={CARD}>
        <p className="text-sm font-semibold">کارهای در انتظار شما</p>
        {state.changes.length === 0 ? (
          <p className="mt-2 text-xs text-[#8d8a7e]">تغییری ثبت نشده است.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {state.changes.slice(0, 5).map((change) => (
              <li
                className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-[#10100f] px-3 py-2.5"
                key={change.id}
              >
                <span className="min-w-0 truncate text-xs text-[#d9d5c9]">{change.title}</span>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] ${STATUS_STYLE[change.status]}`}
                >
                  {STATUS_LABEL[change.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
        <button className={`${GHOST} mt-3`} onClick={() => setTab("changes")} type="button">
          تأیید و بازگردانی
        </button>
      </div>
    </div>
  );
}

function AgentsTab({
  agents,
  sections,
  catalog,
  busy,
  post,
  onAgents,
  onNotice,
  onError,
}: {
  agents: AgentConfig[];
  sections: StudioState["sections"];
  catalog: StudioState["catalog"];
  busy: string;
  post: ApiPost;
  onAgents: (agents: AgentConfig[]) => void;
  onNotice: (text: string) => void;
  onError: (error: unknown) => void;
}) {
  const [search, setSearch] = useState("");
  const [tier, setTier] = useState("all");
  const [draft, setDraft] = useState<Record<string, AgentConfig>>(() =>
    Object.fromEntries(agents.map((agent) => [agent.section, agent])),
  );

  useEffect(() => {
    setDraft(Object.fromEntries(agents.map((agent) => [agent.section, agent])));
  }, [agents]);

  const models = useMemo(() => {
    const term = search.trim().toLowerCase();
    return catalog.filter((model) => {
      if (tier !== "all" && model.tier !== tier) return false;
      if (!term) return true;
      return (
        model.label.toLowerCase().includes(term) ||
        model.id.toLowerCase().includes(term) ||
        model.provider.includes(term)
      );
    });
  }, [catalog, search, tier]);

  const providers = useMemo(
    () => [...new Set(catalog.map((model) => model.provider))],
    [catalog],
  );

  function patch(section: string, values: Partial<AgentConfig>) {
    setDraft((prev) => ({ ...prev, [section]: { ...prev[section], ...values } }));
  }

  async function save(section: string) {
    const agent = draft[section];
    if (!agent) return;
    try {
      const data = await post({
        action: "save-agent",
        section,
        provider: agent.provider,
        model: agent.model,
        tier: agent.tier,
        temperature: agent.temperature,
        personaPrompt: agent.personaPrompt,
        duties: agent.duties,
        enabled: agent.enabled,
      });
      if (Array.isArray(data.agents)) onAgents(data.agents as AgentConfig[]);
      onNotice("تنظیمات دستیار ذخیره شد.");
    } catch (error) {
      onError(error);
    }
  }

  return (
    <div className="space-y-4">
      <div className={`${CARD} flex flex-col gap-3 sm:flex-row sm:items-end`}>
        <div className="min-w-0 flex-1">
          <label className={LABEL}>جست‌وجوی مدل</label>
          <input
            className={INPUT}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="gpt، gemini، llama …"
            value={search}
          />
        </div>
        <div className="sm:w-44">
          <label className={LABEL}>نمایش مدل‌ها</label>
          <select className={INPUT} onChange={(event) => setTier(event.target.value)} value={tier}>
            <option value="all">همهٔ مدل‌ها</option>
            <option value="free">فقط رایگان</option>
            <option value="paid">فقط پولی</option>
          </select>
        </div>
        <p className="text-[11px] text-[#77766e]">{models.length.toLocaleString("fa-IR")} مدل</p>
      </div>

      {sections.map((section) => {
        const agent = draft[section.id];
        if (!agent) return null;
        return (
          <div className={CARD} key={section.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  {section.label}
                  {section.sensitive ? (
                    <span className="rounded-full border border-amber-400/30 px-2 py-0.5 text-[10px] text-amber-200">
                      نیازمند تأیید
                    </span>
                  ) : null}
                </p>
                <p className="mt-1 text-xs text-[#8d8a7e]">{section.description}</p>
              </div>
              <label className="flex items-center gap-2 text-xs text-[#c9c5b8]">
                <input
                  checked={agent.enabled}
                  onChange={(event) => patch(section.id, { enabled: event.target.checked })}
                  type="checkbox"
                />
                فعال
              </label>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className={LABEL}>سرویس‌دهنده</label>
                <select
                  className={INPUT}
                  onChange={(event) => patch(section.id, { provider: event.target.value })}
                  value={agent.provider}
                >
                  {[agent.provider, ...providers.filter((item) => item !== agent.provider)].map(
                    (provider) => (
                      <option key={provider} value={provider}>
                        {provider}
                      </option>
                    ),
                  )}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL}>مدل متخصص</label>
                <select
                  className={INPUT}
                  onChange={(event) => {
                    const model = catalog.find((item) => item.id === event.target.value);
                    patch(section.id, {
                      model: event.target.value,
                      provider: model?.provider ?? agent.provider,
                      tier: model && model.tier === "paid" ? "paid" : "free",
                    });
                  }}
                  value={agent.model}
                >
                  <option value={agent.model}>{agent.model || "انتخاب مدل"}</option>
                  {models
                    .filter((model) => model.id !== agent.model)
                    .map((model) => (
                      <option key={`${model.provider}-${model.id}`} value={model.id}>
                        {model.label} · {model.provider}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className={LABEL}>خلاقیت ({agent.temperature})</label>
                <input
                  className="w-full accent-[#d6ad56]"
                  max={1.2}
                  min={0}
                  onChange={(event) =>
                    patch(section.id, { temperature: Number(event.target.value) })
                  }
                  step={0.1}
                  type="range"
                  value={agent.temperature}
                />
              </div>
            </div>

            <details className="mt-3 rounded-xl border border-white/[0.06] bg-[#10100f] px-3 py-2.5">
              <summary className="cursor-pointer text-xs text-[#c9c5b8]">
                پرامپت شخصیت و شرح وظایف این متخصص
              </summary>
              <div className="mt-3 grid gap-3">
                <div>
                  <label className={LABEL}>پرامپت شخصیت</label>
                  <textarea
                    className={`${INPUT} min-h-20`}
                    onChange={(event) => patch(section.id, { personaPrompt: event.target.value })}
                    value={agent.personaPrompt}
                  />
                </div>
                <div>
                  <label className={LABEL}>شرح وظایف</label>
                  <textarea
                    className={`${INPUT} min-h-20`}
                    onChange={(event) => patch(section.id, { duties: event.target.value })}
                    value={agent.duties}
                  />
                </div>
              </div>
            </details>

            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-[10px] text-[#77766e]">
                {agent.updatedAt
                  ? `آخرین ذخیره: ${new Date(agent.updatedAt).toLocaleString("fa-IR")}`
                  : "هنوز ذخیره نشده"}
              </p>
              <button
                className={BTN}
                disabled={busy === "save-agent"}
                onClick={() => void save(section.id)}
                type="button"
              >
                ذخیرهٔ دستیار
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
