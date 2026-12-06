"use client";

import { useState } from "react";
import {
  BTN,
  CARD,
  GHOST,
  INPUT,
  LABEL,
  type StudioState,
  type TabProps,
  type Tenant,
} from "./studio-kit";

const PROVIDER_OPTIONS = [
  { id: "groq", label: "Groq (رایگان)" },
  { id: "google", label: "Google Gemini" },
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
  { id: "mistral", label: "Mistral" },
  { id: "deepseek", label: "DeepSeek" },
  { id: "openrouter", label: "OpenRouter" },
  { id: "custom", label: "API سازگار با OpenAI" },
];

export default function StudioContent({
  tab,
  state,
  tenant,
  busy,
  post,
  reload,
  onNotice,
  onError,
}: TabProps & {
  tab: "keys" | "content" | "appearance" | "menu";
  state: StudioState;
  tenant?: Tenant;
}) {
  if (tab === "keys") {
    return <KeysTab state={state} busy={busy} post={post} reload={reload} onNotice={onNotice} onError={onError} />;
  }
  if (tab === "content") {
    return (
      <ContentTab
        state={state}
        tenant={tenant}
        busy={busy}
        post={post}
        reload={reload}
        onNotice={onNotice}
        onError={onError}
      />
    );
  }
  if (tab === "appearance") {
    return (
      <AppearanceTab
        state={state}
        busy={busy}
        post={post}
        reload={reload}
        onNotice={onNotice}
        onError={onError}
      />
    );
  }
  return (
    <MenuTab
      state={state}
      slug={tenant?.slug ?? ""}
      busy={busy}
      post={post}
      reload={reload}
      onNotice={onNotice}
      onError={onError}
    />
  );
}

function KeysTab({ state, busy, post, reload, onNotice, onError }: TabProps & { state: StudioState }) {
  const [provider, setProvider] = useState("groq");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [baseUrl, setBaseUrl] = useState("");

  async function save() {
    try {
      await post({ action: "save-key", provider, apiKey, model, baseUrl });
      setApiKey("");
      onNotice("کلید سرویس ذخیره شد؛ دستیارها و تولید رسانه از آن استفاده می‌کنند.");
      await reload();
    } catch (error) {
      onError(error);
    }
  }

  return (
    <div className="space-y-4">
      <div className={CARD}>
        <p className="text-sm font-semibold">سرویس‌های متصل</p>
        {state.providers.length === 0 ? (
          <p className="mt-2 text-xs text-[#8d8a7e]">هنوز هیچ سرویسی ثبت نشده است.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {state.providers.map((item) => (
              <li
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-[#10100f] px-3 py-2.5"
                key={item.provider}
              >
                <span className="text-xs text-[#e8dfc7]" dir="ltr">
                  {item.provider} · {item.model || "مدل پیش‌فرض"}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] ${
                    item.hasKey && item.enabled
                      ? "border-emerald-400/30 text-emerald-200"
                      : "border-amber-400/30 text-amber-200"
                  }`}
                >
                  {item.hasKey ? (item.enabled ? "فعال" : "خاموش") : "بدون کلید"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={CARD}>
        <p className="text-sm font-semibold">افزودن یا تغییر کلید</p>
        <p className="mt-1 text-[11px] leading-5 text-[#8d8a7e]">
          کلید فقط در Supabase خودتان ذخیره می‌شود و در پاسخ API برنمی‌گردد.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className={LABEL}>سرویس</label>
            <select className={INPUT} onChange={(event) => setProvider(event.target.value)} value={provider}>
              {PROVIDER_OPTIONS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL}>کلید API</label>
            <input
              className={INPUT}
              dir="ltr"
              onChange={(event) => setApiKey(event.target.value)}
              placeholder="sk-…"
              type="password"
              value={apiKey}
            />
          </div>
          <div>
            <label className={LABEL}>مدل پیش‌فرض (اختیاری)</label>
            <input
              className={INPUT}
              dir="ltr"
              onChange={(event) => setModel(event.target.value)}
              placeholder="llama-3.3-70b-versatile"
              value={model}
            />
          </div>
          <div>
            <label className={LABEL}>آدرس پایه (اختیاری)</label>
            <input
              className={INPUT}
              dir="ltr"
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder="https://api.openai.com/v1"
              value={baseUrl}
            />
          </div>
        </div>
        <button className={`${BTN} mt-3`} disabled={busy === "save-key" || !apiKey.trim()} onClick={() => void save()} type="button">
          ذخیرهٔ کلید
        </button>
      </div>
    </div>
  );
}

function ContentTab({
  state,
  tenant,
  busy,
  post,
  reload,
  onNotice,
  onError,
}: TabProps & { state: StudioState; tenant?: Tenant }) {
  const [section, setSection] = useState("storefront_home");
  const [target, setTarget] = useState("heroTitle");
  const [brief, setBrief] = useState("");
  const [draft, setDraft] = useState("");
  const [meta, setMeta] = useState("");

  async function generate() {
    try {
      const data = await post({ action: "generate-content", section, brief });
      const result = data.draft as { content?: string; provider?: string; model?: string } | undefined;
      if (!result?.content) throw new Error("خروجی خالی بود.");
      setDraft(result.content);
      setMeta(`${result.provider} · ${result.model}`);
      onNotice("پیش‌نویس تولید شد؛ بازبینی کنید و برای تأیید ثبت کنید.");
    } catch (error) {
      onError(error);
    }
  }

  async function save() {
    if (!draft.trim()) {
      onError(new Error("متنی برای ثبت وجود ندارد."));
      return;
    }
    try {
      await post({
        action: "save-change",
        kind: "texts",
        title: `محتوای ${state.sections.find((item) => item.id === section)?.label ?? section}`,
        summary: brief.slice(0, 300),
        payload: { [target]: draft },
      });
      onNotice("در تب «تأیید و بازگردانی» منتظر تأیید شماست.");
      await reload();
    } catch (error) {
      onError(error);
    }
  }

  return (
    <div className="space-y-4">
      <div className={CARD}>
        <p className="text-sm font-semibold">تولید محتوا برای {tenant?.name ?? "فروشگاه"}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className={LABEL}>بخش</label>
            <select className={INPUT} onChange={(event) => setSection(event.target.value)} value={section}>
              {state.sections
                .filter((item) => item.id !== "media" && item.id !== "code")
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className={LABEL}>محل اعمال</label>
            <select className={INPUT} onChange={(event) => setTarget(event.target.value)} value={target}>
              <option value="heroTitle">تیتر صفحه اصلی</option>
              <option value="heroSubtitle">زیرتیتر صفحه اصلی</option>
              <option value="description">معرفی فروشگاه</option>
              <option value="name">نام فروشگاه</option>
            </select>
          </div>
        </div>
        <div className="mt-3">
          <label className={LABEL}>درخواست شما</label>
          <textarea
            className={`${INPUT} min-h-24`}
            onChange={(event) => setBrief(event.target.value)}
            placeholder="مثلاً: تیتر کوتاه و لوکس با تأکید بر طلای دست‌ساز"
            value={brief}
          />
        </div>
        <div className="mt-3 rounded-xl border border-white/[0.06] bg-[#10100f] p-3 text-[11px] leading-5 text-[#8d8a7e]">
          <p>تیتر فعلی: {state.overrides.heroTitle || "پیش‌فرض فروشگاه"}</p>
          <p>زیرتیتر: {state.overrides.heroSubtitle || "—"}</p>
        </div>
        <button
          className={`${BTN} mt-3`}
          disabled={busy === "generate-content" || !brief.trim()}
          onClick={() => void generate()}
          type="button"
        >
          {busy === "generate-content" ? "در حال تولید…" : "تولید پیش‌نویس"}
        </button>
      </div>

      <div className={CARD}>
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">پیش‌نویس</p>
          <span className="text-[10px] text-[#77766e]" dir="ltr">
            {meta}
          </span>
        </div>
        <textarea
          className={`${INPUT} mt-2 min-h-56 leading-7`}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="خروجی مدل اینجا می‌آید و قابل ویرایش است."
          value={draft}
        />
        <button className={`${BTN} mt-3`} disabled={!draft.trim()} onClick={() => void save()} type="button">
          ثبت برای تأیید
        </button>
      </div>
    </div>
  );
}

function AppearanceTab({
  state,
  busy,
  post,
  reload,
  onNotice,
  onError,
}: TabProps & { state: StudioState }) {
  const [colors, setColors] = useState<Record<string, string>>({
    primary: state.overrides.theme?.primary ?? "#d4af37",
    background: state.overrides.theme?.background ?? "#0a0a0a",
    text: state.overrides.theme?.text ?? "#ffffff",
    accent: state.overrides.theme?.accent ?? "#e2c16d",
    card: state.overrides.theme?.card ?? "#151514",
  });
  const [css, setCss] = useState(state.overrides.customCss ?? "");

  async function save() {
    try {
      await post({
        action: "save-change",
        kind: "theme",
        title: "تغییر رنگ و ظاهر سایت",
        summary: "پالت رنگ و CSS سفارشی",
        payload: { theme: colors, customCss: css },
      });
      onNotice("تغییر ظاهر ثبت شد؛ بعد از تأیید روی سایت اعمال می‌شود.");
      await reload();
    } catch (error) {
      onError(error);
    }
  }

  return (
    <div className="space-y-4">
      <div className={CARD}>
        <p className="text-sm font-semibold">پالت رنگ</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["primary", "رنگ اصلی"],
            ["background", "پس‌زمینه"],
            ["text", "متن"],
            ["accent", "تأکید"],
            ["card", "کارت"],
          ].map(([key, label]) => (
            <div key={key}>
              <label className={LABEL}>{label}</label>
              <div className="flex items-center gap-2">
                <input
                  className="h-10 w-12 cursor-pointer rounded-lg border border-white/10 bg-transparent"
                  onChange={(event) => setColors((prev) => ({ ...prev, [key]: event.target.value }))}
                  type="color"
                  value={colors[key]}
                />
                <input
                  className={INPUT}
                  onChange={(event) => setColors((prev) => ({ ...prev, [key]: event.target.value }))}
                  value={colors[key]}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2 rounded-xl border border-white/[0.06] p-3" style={{ background: colors.background, color: colors.text }}>
          <span className="rounded-lg px-3 py-1.5 text-xs" style={{ background: colors.primary, color: colors.background }}>
            دکمهٔ اصلی
          </span>
          <span className="rounded-lg px-3 py-1.5 text-xs" style={{ background: colors.card, color: colors.text }}>
            کارت نمونه
          </span>
          <span className="rounded-lg px-3 py-1.5 text-xs" style={{ background: colors.accent, color: colors.background }}>
            تأکید
          </span>
        </div>
      </div>

      <div className={CARD}>
        <p className="text-sm font-semibold">CSS سفارشی</p>
        <p className="mt-1 text-[11px] text-[#8d8a7e]">
          فقط متغیرهای ظاهری و تایپوگرافی؛ CSS در پیش‌نمایش هم اعمال می‌شود.
        </p>
        <textarea
          className={`${INPUT} mt-2 min-h-40 font-mono text-xs leading-6`}
          dir="ltr"
          onChange={(event) => setCss(event.target.value)}
          placeholder=".storefront-theme h1 { letter-spacing: -0.02em; }"
          value={css}
        />
        <button className={`${BTN} mt-3`} disabled={busy === "save-change"} onClick={() => void save()} type="button">
          ثبت برای تأیید
        </button>
      </div>
    </div>
  );
}

function MenuTab({
  state,
  slug,
  busy,
  post,
  reload,
  onNotice,
  onError,
}: TabProps & { state: StudioState; slug: string }) {
  const [items, setItems] = useState<{ label: string; href: string }[]>(
    state.overrides.menu && state.overrides.menu.length > 0
      ? state.overrides.menu
      : [
          { label: "محصولات", href: `/${slug}#products` },
          { label: "تماس با ما", href: `/${slug}/contact` },
        ],
  );

  function update(index: number, patch: { label?: string; href?: string }) {
    setItems((prev) => prev.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function move(index: number, direction: -1 | 1) {
    setItems((prev) => {
      const next = [...prev];
      const target = index + direction;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function save() {
    const cleaned = items.filter((item) => item.label.trim() && item.href.trim());
    if (cleaned.length === 0) {
      onError(new Error("حداقل یک آیتم منو لازم است."));
      return;
    }
    try {
      await post({
        action: "save-change",
        kind: "menu",
        title: "تغییر منو و چیدمان سایت",
        summary: cleaned.map((item) => item.label).join(" · ").slice(0, 300),
        payload: { menu: cleaned },
      });
      onNotice("منوی جدید ثبت شد؛ بعد از تأیید روی سایت نمایش داده می‌شود.");
      await reload();
    } catch (error) {
      onError(error);
    }
  }

  return (
    <div className={CARD}>
      <p className="text-sm font-semibold">آیتم‌های منو</p>
      <p className="mt-1 text-[11px] text-[#8d8a7e]">
        آدرس نسبی مثل <span dir="ltr">/contact</span> خودکار به مسیر همین فروشگاه تبدیل می‌شود.
      </p>
      <div className="mt-3 space-y-2">
        {items.map((item, index) => (
          <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]" key={`${index}-${item.href}`}>
            <input
              className={INPUT}
              onChange={(event) => update(index, { label: event.target.value })}
              placeholder="عنوان"
              value={item.label}
            />
            <input
              className={INPUT}
              dir="ltr"
              onChange={(event) => update(index, { href: event.target.value })}
              placeholder="/contact"
              value={item.href}
            />
            <div className="flex items-center gap-1">
              <button className={GHOST} onClick={() => move(index, -1)} type="button">
                ↑
              </button>
              <button className={GHOST} onClick={() => move(index, 1)} type="button">
                ↓
              </button>
              <button
                className={GHOST}
                onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                type="button"
              >
                حذف
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          className={GHOST}
          onClick={() => setItems((prev) => [...prev, { label: "", href: "" }])}
          type="button"
        >
          + افزودن آیتم
        </button>
        <button className={BTN} disabled={busy === "save-change"} onClick={() => void save()} type="button">
          ثبت برای تأیید
        </button>
      </div>
    </div>
  );
}
