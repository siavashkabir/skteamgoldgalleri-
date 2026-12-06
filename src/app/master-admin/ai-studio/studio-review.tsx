"use client";

import { useEffect, useRef, useState } from "react";
import {
  BTN,
  CARD,
  GHOST,
  INPUT,
  LABEL,
  STATUS_LABEL,
  STATUS_STYLE,
  type StudioState,
  type TabProps,
  type Tenant,
} from "./studio-kit";

export default function StudioReview({
  tab,
  state,
  tenant,
  tenantId,
  busy,
  post,
  reload,
  onNotice,
  onError,
}: TabProps & {
  tab: "changes" | "persona" | "master" | "chat";
  state: StudioState;
  tenant?: Tenant;
  tenantId: string;
}) {
  if (tab === "changes") {
    return <ChangesTab changes={state.changes} busy={busy} post={post} reload={reload} onNotice={onNotice} onError={onError} />;
  }
  if (tab === "persona") {
    return (
      <PersonaTab
        persona={state.persona}
        tenant={tenant}
        busy={busy}
        post={post}
        reload={reload}
        onNotice={onNotice}
        onError={onError}
      />
    );
  }
  if (tab === "master") {
    return (
      <MasterTab
        settings={state.settings}
        busy={busy}
        post={post}
        reload={reload}
        onNotice={onNotice}
        onError={onError}
      />
    );
  }
  return (
    <div className="space-y-3">
      <ChatTab
        tenantId={tenantId}
        tenant={tenant}
        persona={state.persona}
        masterPrompt={state.settings.masterPersona.prompt}
      />
      <p className="text-[10px] leading-5 text-[#77766e]">
        این گفت‌وگو از شخصیت پنل مادر و شخصیت همین فروشگاه پیروی می‌کند و اندازهٔ پنل را تغییر نمی‌دهد.
      </p>
    </div>
  );
}

function ChangesTab({
  changes,
  busy,
  post,
  reload,
  onNotice,
  onError,
}: TabProps & { changes: StudioState["changes"] }) {
  const [confirmId, setConfirmId] = useState("");

  async function decide(id: string, decision: "approve" | "reject" | "rollback") {
    try {
      await post({ action: "decide-change", id, decision, confirm: decision !== "reject" });
      setConfirmId("");
      onNotice(
        decision === "approve"
          ? "تغییر تأیید و روی سایت اعمال شد."
          : decision === "rollback"
            ? "تغییر به وضعیت قبلی بازگردانده شد."
            : "تغییر رد شد.",
      );
      await reload();
    } catch (error) {
      onError(error);
    }
  }

  return (
    <div className="space-y-3">
      {changes.length === 0 ? (
        <div className={CARD}>
          <p className="text-xs text-[#8d8a7e]">هنوز تغییری ثبت نشده است.</p>
        </div>
      ) : null}
      {changes.map((change) => (
        <div className={CARD} key={change.id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{change.title}</p>
              <p className="mt-1 line-clamp-2 text-[11px] leading-5 text-[#8d8a7e]">
                {change.summary || "بدون توضیح"}
              </p>
              <p className="mt-1 text-[10px] text-[#77766e]">
                {change.kind} · {new Date(change.createdAt).toLocaleString("fa-IR")}
              </p>
            </div>
            <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] ${STATUS_STYLE[change.status]}`}>
              {STATUS_LABEL[change.status]}
            </span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {change.status === "pending" ? (
              <>
                <label className="flex items-center gap-2 text-[11px] text-[#c9c5b8]">
                  <input
                    checked={confirmId === change.id}
                    onChange={(event) => setConfirmId(event.target.checked ? change.id : "")}
                    type="checkbox"
                  />
                  تأیید می‌کنم که این تغییر روی سایت اعمال شود
                </label>
                <button
                  className={BTN}
                  disabled={confirmId !== change.id || busy === "decide-change"}
                  onClick={() => void decide(change.id, "approve")}
                  type="button"
                >
                  تأیید و اعمال
                </button>
                <button
                  className={GHOST}
                  disabled={busy === "decide-change"}
                  onClick={() => void decide(change.id, "reject")}
                  type="button"
                >
                  رد کردن
                </button>
              </>
            ) : null}
            {change.status === "approved" ? (
              <button
                className={GHOST}
                disabled={busy === "decide-change"}
                onClick={() => void decide(change.id, "rollback")}
                type="button"
              >
                بازگردانی به وضعیت قبل
              </button>
            ) : null}
          </div>
        </div>
      ))}
    </div>
  );
}

function PersonaTab({
  persona,
  tenant,
  busy,
  post,
  reload,
  onNotice,
  onError,
}: TabProps & { persona: StudioState["persona"]; tenant?: Tenant }) {
  const [form, setForm] = useState(persona);

  useEffect(() => setForm(persona), [persona]);

  async function save() {
    try {
      await post({ action: "save-persona", ...form });
      onNotice("شخصیت و شرح وظایف این فروشگاه ذخیره شد.");
      await reload();
    } catch (error) {
      onError(error);
    }
  }

  return (
    <div className={CARD}>
      <p className="text-sm font-semibold">شخصیت اختصاصی {tenant?.name ?? "فروشگاه"}</p>
      <p className="mt-1 text-[11px] leading-5 text-[#8d8a7e]">
        این تنظیمات فقط برای همین فروشگاه است و با شخصیت پنل مادر تفاوت دارد.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className={LABEL}>نام نمایشی دستیار</label>
          <input
            className={INPUT}
            onChange={(event) => setForm({ ...form, displayName: event.target.value })}
            placeholder="مشاور گالری"
            value={form.displayName}
          />
        </div>
        <div>
          <label className={LABEL}>نقش</label>
          <select
            className={INPUT}
            onChange={(event) => setForm({ ...form, mode: event.target.value })}
            value={form.mode}
          >
            <option value="site">دستیار تخصصی سایت</option>
            <option value="secretary">منشی فروش</option>
            <option value="general">پاسخ‌گوی عمومی</option>
          </select>
        </div>
      </div>
      <div className="mt-3">
        <label className={LABEL}>پرامپت شخصیت</label>
        <textarea
          className={`${INPUT} min-h-28`}
          onChange={(event) => setForm({ ...form, customPrompt: event.target.value })}
          placeholder="لحن، قواعد پاسخ‌گویی و محدودیت‌های این فروشگاه"
          value={form.customPrompt}
        />
      </div>
      <div className="mt-3">
        <label className={LABEL}>شرح وظایف</label>
        <textarea
          className={`${INPUT} min-h-24`}
          onChange={(event) => setForm({ ...form, duties: event.target.value })}
          placeholder="چه کارهایی انجام دهد و از چه کارهایی پرهیز کند"
          value={form.duties}
        />
      </div>
      <div className="mt-3">
        <label className={LABEL}>موضوعات مجاز</label>
        <textarea
          className={`${INPUT} min-h-20`}
          onChange={(event) => setForm({ ...form, allowedTopics: event.target.value })}
          placeholder="هر موضوع در یک خط"
          value={form.allowedTopics}
        />
      </div>
      <button className={`${BTN} mt-3`} disabled={busy === "save-persona"} onClick={() => void save()} type="button">
        ذخیرهٔ شخصیت فروشگاه
      </button>
    </div>
  );
}

function MasterTab({
  settings,
  busy,
  post,
  reload,
  onNotice,
  onError,
}: TabProps & { settings: StudioState["settings"] }) {
  const [form, setForm] = useState(settings);

  useEffect(() => setForm(settings), [settings]);

  async function save() {
    try {
      await post({
        action: "save-settings",
        autoRefreshEnabled: form.autoRefreshEnabled,
        autoRefreshHours: form.autoRefreshHours,
        catalogTier: form.catalogTier,
        siteBaseUrl: form.siteBaseUrl,
        masterPersona: form.masterPersona,
      });
      onNotice("تنظیمات استودیو ذخیره شد.");
      await reload();
    } catch (error) {
      onError(error);
    }
  }

  async function refresh() {
    try {
      const data = await post({ action: "refresh-catalog" });
      const errors = Array.isArray(data.errors) ? (data.errors as string[]) : [];
      onNotice(errors.length > 0 ? `فهرست مدل‌ها به‌روز شد؛ هشدار: ${errors.join("، ")}` : "فهرست مدل‌ها به‌روز شد.");
      await reload();
    } catch (error) {
      onError(error);
    }
  }

  return (
    <div className="space-y-4">
      <div className={CARD}>
        <p className="text-sm font-semibold">شخصیت صفحه اصلی پنل مادر</p>
        <p className="mt-1 text-[11px] text-[#8d8a7e]">
          جدا از شخصیت فروشگاه‌ها؛ در گفت‌وگوی همین پنل استفاده می‌شود.
        </p>
        <div className="mt-3">
          <label className={LABEL}>پرامپت شخصیت</label>
          <textarea
            className={`${INPUT} min-h-24`}
            onChange={(event) =>
              setForm({ ...form, masterPersona: { ...form.masterPersona, prompt: event.target.value } })
            }
            value={form.masterPersona.prompt}
          />
        </div>
        <div className="mt-3">
          <label className={LABEL}>شرح وظایف</label>
          <textarea
            className={`${INPUT} min-h-20`}
            onChange={(event) =>
              setForm({ ...form, masterPersona: { ...form.masterPersona, duties: event.target.value } })
            }
            value={form.masterPersona.duties}
          />
        </div>
        <div className="mt-3">
          <label className={LABEL}>لحن</label>
          <input
            className={INPUT}
            onChange={(event) =>
              setForm({ ...form, masterPersona: { ...form.masterPersona, tone: event.target.value } })
            }
            value={form.masterPersona.tone}
          />
        </div>
      </div>

      <div className={CARD}>
        <p className="text-sm font-semibold">به‌روزرسانی خودکار مدل‌ها</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-xs text-[#c9c5b8]">
            <input
              checked={form.autoRefreshEnabled}
              onChange={(event) => setForm({ ...form, autoRefreshEnabled: event.target.checked })}
              type="checkbox"
            />
            به‌روزرسانی خودکار فعال باشد
          </label>
          <div>
            <label className={LABEL}>هر چند ساعت</label>
            <input
              className={INPUT}
              max={168}
              min={1}
              onChange={(event) => setForm({ ...form, autoRefreshHours: Number(event.target.value) })}
              type="number"
              value={form.autoRefreshHours}
            />
          </div>
          <div>
            <label className={LABEL}>فیلتر پیش‌فرض مدل‌ها</label>
            <select
              className={INPUT}
              onChange={(event) => setForm({ ...form, catalogTier: event.target.value as typeof form.catalogTier })}
              value={form.catalogTier}
            >
              <option value="all">همه</option>
              <option value="free">رایگان</option>
              <option value="paid">پولی</option>
            </select>
          </div>
          <div>
            <label className={LABEL}>آدرس پایه سایت‌ها (اختیاری)</label>
            <input
              className={INPUT}
              dir="ltr"
              onChange={(event) => setForm({ ...form, siteBaseUrl: event.target.value })}
              placeholder="https://your-domain.example"
              value={form.siteBaseUrl}
            />
          </div>
        </div>
        <p className="mt-3 text-[10px] text-[#77766e]">
          آخرین به‌روزرسانی: {form.lastCatalogSync ? new Date(form.lastCatalogSync).toLocaleString("fa-IR") : "—"}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={BTN} disabled={busy === "save-settings"} onClick={() => void save()} type="button">
            ذخیرهٔ تنظیمات
          </button>
          <button className={GHOST} disabled={busy === "refresh-catalog"} onClick={() => void refresh()} type="button">
            {busy === "refresh-catalog" ? "در حال به‌روزرسانی…" : "به‌روزرسانی دستی مدل‌ها"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ChatTab({
  tenantId,
  tenant,
  persona,
  masterPrompt,
}: {
  tenantId: string;
  tenant?: Tenant;
  persona: StudioState["persona"];
  masterPrompt: string;
}) {
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages, busy]);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/master/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          messages: next,
          persona: {
            mode: persona.mode,
            allowedTopics: persona.allowedTopics,
            customPrompt: [masterPrompt, persona.customPrompt, persona.duties ? `شرح وظایف: ${persona.duties}` : ""]
              .filter(Boolean)
              .join("\n\n"),
          },
        }),
      });
      const data = (await response.json()) as { reply?: string; error?: string };
      if (!response.ok || !data.reply) throw new Error(data.error ?? "پاسخ‌گویی انجام نشد.");
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "پاسخ‌گویی انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-[min(70vh,560px)] min-h-[420px] flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#151514]">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
        <div>
          <p className="text-sm font-semibold">{persona.displayName || "دستیار پنل مادر"}</p>
          <p className="text-[10px] text-[#77766e]">{tenant?.name ?? "فروشگاه"}</p>
        </div>
        <button
          className={GHOST}
          onClick={() => {
            setMessages([]);
            setError("");
          }}
          type="button"
        >
          گفت‌وگوی جدید
        </button>
      </div>

      <div className="ai-scroll min-h-0 flex-1 space-y-2.5 overflow-y-auto px-4 py-3" ref={listRef}>
        {messages.length === 0 ? (
          <p className="mt-6 text-center text-xs text-[#77766e]">
            گفت‌وگو با دستیار همین فروشگاه؛ اندازهٔ پنل ثابت می‌ماند.
          </p>
        ) : null}
        {messages.map((message, index) => (
          <div
            className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs leading-6 ${
              message.role === "user"
                ? "mr-auto bg-[#d6ad56]/15 text-[#f3e9d0]"
                : "ml-auto border border-white/[0.07] bg-[#10100f] text-[#d9d5c9]"
            }`}
            key={`${message.role}-${index}`}
          >
            {message.content}
          </div>
        ))}
        {busy ? <p className="ml-auto text-[10px] text-[#77766e]">دستیار در حال نوشتن…</p> : null}
        {error ? <p className="mr-auto text-[10px] text-red-300">{error}</p> : null}
      </div>

      <form
        className="flex shrink-0 items-end gap-2 border-t border-white/[0.07] px-3 py-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <textarea
          className="h-11 min-h-11 flex-1 resize-none rounded-xl border border-white/10 bg-[#10100f] px-3 py-2.5 text-sm leading-6 outline-none focus:border-[#d6ad56]/50"
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send();
            }
          }}
          placeholder="پیام خود را بنویسید… (Enter برای ارسال)"
          value={input}
        />
        <button className={BTN} disabled={busy || !input.trim()} type="submit">
          ارسال
        </button>
      </form>
    </div>
  );
}
