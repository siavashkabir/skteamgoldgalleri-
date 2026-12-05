"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { buildThemePreviewVars, summarizeThemeChanges } from "@/lib/theme-assistant";
import type { ThemeSettings } from "@/lib/theme-settings";
import { saveTenantThemeFromAssistant } from "./theme-assistant-actions";

type TenantOption = {
  id: string;
  name: string;
  theme: ThemeSettings;
};

type ChatEntry = {
  id: string;
  role: "user" | "assistant";
  text: string;
  changes?: string[];
};

type Props = {
  tenants: TenantOption[];
};

const SURFACE = "rounded-2xl border border-white/[0.08] bg-[#151514] p-4 sm:p-5";

/**
 * کارت پیش‌نمایش زنده.
 * نکتهٔ اصلیِ رفع باگ قبلی: این کارت هرگز از درخت React حذف یا remount نمی‌شود،
 * انیمیشن/محو‌شدگی ندارد، و متغیرهای CSS هم با style و هم به‌صورت imperative
 * (setProperty روی همان DOM node) نوشته می‌شوند؛ پس تغییر دوم و سوم هم اعمال می‌شود
 * و پیش‌نمایش «گم» نمی‌شود.
 */
export function StorefrontPreview({
  theme,
  revision,
}: {
  theme: ThemeSettings;
  revision: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const vars = useMemo(() => buildThemePreviewVars(theme), [theme]);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    for (const [name, value] of Object.entries(vars)) {
      node.style.setProperty(name, value);
    }
  }, [vars]);

  const style = {
    ...vars,
    backgroundColor: theme.background,
    color: theme.text,
    borderColor: theme.accent,
    backgroundImage: theme.bgImageUrl
      ? `linear-gradient(rgba(0,0,0,${theme.bgOpacity / 100}), rgba(0,0,0,${theme.bgOpacity / 100})), url("${theme.bgImageUrl}")`
      : undefined,
    backgroundSize: "cover",
    backgroundPosition: "center",
  } as CSSProperties;

  return (
    <div
      aria-label="پیش‌نمایش زنده پوسته"
      aria-live="polite"
      className="overflow-hidden rounded-2xl border-2"
      dir="rtl"
      ref={ref}
      style={style}
    >
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold" style={{ backgroundColor: theme.card, color: theme.accent }}>
          س
        </span>
        <span className="text-xs" style={{ color: theme.accent }}>فروشگاه نمونه</span>
        <span className="flex gap-1.5">
          <i className="block h-1.5 w-6 rounded-full" style={{ backgroundColor: theme.card }} />
          <i className="block h-1.5 w-6 rounded-full" style={{ backgroundColor: theme.card }} />
          <i className="block h-1.5 w-6 rounded-full" style={{ backgroundColor: theme.primary }} />
        </span>
      </div>

      <div className="px-4 py-6">
        <p className="text-[11px]" style={{ color: theme.accent }}>گالری طلا و جواهر</p>
        <p className="mt-2 text-xl font-semibold">درخشش اصیل، انتخاب شما</p>
        <p className="mt-1 text-xs opacity-80">سفارش اختصاصی، اجرت شفاف و ارسال بیمه‌شده.</p>
        <span
          className="mt-4 inline-block rounded-lg px-4 py-2 text-xs font-semibold"
          style={{ backgroundColor: theme.primary, color: theme.background, borderRadius: "var(--theme-radius)" }}
        >
          مشاهدهٔ محصولات
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 px-4 pb-5">
        {["انگشتر", "گردنبند", "دستبند"].map((label) => (
          <div
            key={label}
            className="p-2 text-center text-[11px]"
            style={{ backgroundColor: theme.card, borderRadius: "var(--theme-radius)" }}
          >
            <span className="mx-auto mb-2 block h-8 rounded" style={{ backgroundColor: theme.accent, opacity: 0.35 }} />
            {label}
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 text-[10px] opacity-70">
        <span>پیش‌نمایش زنده</span>
        <span>نسخهٔ {String(revision)}</span>
      </div>
    </div>
  );
}

export default function ThemeAssistantPanel({ tenants }: Props) {
  const [tenantId, setTenantId] = useState(tenants[0]?.id ?? "");
  const selected = tenants.find((tenant) => tenant.id === tenantId) ?? tenants[0] ?? null;

  const [savedTheme, setSavedTheme] = useState<ThemeSettings | null>(selected?.theme ?? null);
  const [draftTheme, setDraftTheme] = useState<ThemeSettings | null>(selected?.theme ?? null);
  const [entries, setEntries] = useState<ChatEntry[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [revision, setRevision] = useState(1);

  useEffect(() => {
    setSavedTheme(selected?.theme ?? null);
    setDraftTheme(selected?.theme ?? null);
    setEntries([]);
    setInput("");
    setError(null);
    setNotice(null);
  }, [selected?.id, selected?.theme]);

  const pendingChanges = useMemo(
    () =>
      draftTheme && savedTheme ? summarizeThemeChanges(savedTheme, draftTheme) : [],
    [draftTheme, savedTheme],
  );

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || !tenantId || busy) return;

    const userEntry: ChatEntry = { id: `u-${Date.now()}`, role: "user", text };
    const history = [...entries, userEntry];
    setEntries(history);
    setInput("");
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/master/theme-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          messages: history.map((entry) => ({ role: entry.role, content: entry.text })),
        }),
      });
      const data = (await response.json()) as {
        reply?: string;
        theme?: ThemeSettings;
        changes?: string[];
        error?: string;
      };

      if (!response.ok || !data.theme) {
        throw new Error(data.error ?? "دستیار پاسخ معتبری برنگرداند.");
      }

      setDraftTheme(data.theme);
      setRevision((current) => current + 1);
      setEntries((current) => [
        ...current,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: data.reply ?? "پیش‌نمایش به‌روز شد.",
          changes: data.changes ?? [],
        },
      ]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "ارتباط با دستیار برقرار نشد.");
    } finally {
      setBusy(false);
    }
  }, [busy, entries, input, tenantId]);

  const apply = useCallback(async () => {
    if (!tenantId || !draftTheme || saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const result = await saveTenantThemeFromAssistant(tenantId, draftTheme);
      if (result.error) {
        setError(result.error);
        return;
      }
      setSavedTheme(draftTheme);
      setNotice("تم ذخیره شد و روی فروشگاه اعمال شد.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "ذخیرهٔ تم انجام نشد.");
    } finally {
      setSaving(false);
    }
  }, [draftTheme, saving, tenantId]);

  const revert = useCallback(() => {
    setDraftTheme(savedTheme);
    setEntries([]);
    setNotice("پیش‌نمایش به تم ذخیره‌شده برگشت.");
    setRevision((current) => current + 1);
  }, [savedTheme]);

  if (!selected || !draftTheme) {
    return (
      <section className={SURFACE}>
        <h2 className="text-base font-semibold">دستیار پوسته</h2>
        <p className="mt-2 text-sm text-[#929085]">برای استفاده ابتدا یک فروشگاه بسازید.</p>
      </section>
    );
  }

  return (
    <section aria-labelledby="theme-assistant-heading" className={SURFACE}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold" id="theme-assistant-heading">
            دستیار پوسته با هوش مصنوعی
          </h2>
          <p className="mt-1 text-xs text-[#858378]">
            بگویید تم را چطور می‌خواهید؛ پیش‌نمایش زنده به‌روز می‌شود و فقط با تأیید شما ذخیره می‌شود.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs text-[#c5c1b6]">
          فروشگاه
          <select
            className="rounded-lg border border-white/10 bg-[#10100f] px-3 py-2 text-xs"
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

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex min-h-[22rem] flex-col rounded-xl border border-white/[0.07] bg-[#10100f] p-3">
          <div className="mb-2 flex-1 space-y-2 overflow-y-auto pr-1" aria-live="polite">
            {entries.length === 0 ? (
              <p className="rounded-lg bg-white/[0.03] p-3 text-xs leading-6 text-[#9c9a90]">
                نمونه: «تم سبز زمردی با متن کرم بساز»، «پس‌زمینه را یک درجه تیره‌تر کن»، «رنگ تاکیدی را نقره‌ای کن».
              </p>
            ) : (
              entries.map((entry) => (
                <div
                  className={
                    entry.role === "user"
                      ? "ml-6 rounded-lg bg-[#d6ad56]/[0.12] p-3 text-xs leading-6 text-[#f0e7cf]"
                      : "mr-6 rounded-lg bg-white/[0.04] p-3 text-xs leading-6 text-[#d8d4c8]"
                  }
                  key={entry.id}
                >
                  <p>{entry.text}</p>
                  {entry.changes && entry.changes.length > 0 ? (
                    <ul className="mt-2 space-y-1 text-[11px] text-[#9c9a90]">
                      {entry.changes.map((change) => (
                        <li key={change}>• {change}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))
            )}
          </div>

          <form
            className="mt-2 flex items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <textarea
              className="min-h-[2.75rem] flex-1 resize-y rounded-lg border border-white/10 bg-[#151514] px-3 py-2 text-xs leading-6 outline-none focus:border-[#d6ad56]/50"
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void send();
                }
              }}
              placeholder="تغییر پوسته را بنویسید… (Enter برای ارسال)"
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
        </div>

        <div className="space-y-3">
          <StorefrontPreview revision={revision} theme={draftTheme} />

          {pendingChanges.length > 0 ? (
            <div className="rounded-xl border border-[#d6ad56]/20 bg-[#d6ad56]/[0.04] p-3 text-[11px] leading-6 text-[#ded3b4]">
              <p className="mb-1 font-semibold">تغییرات تاییدنشده</p>
              <ul className="space-y-0.5">
                {pendingChanges.map((change) => (
                  <li key={change}>• {change}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {error ? (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-300">{error}</p>
          ) : null}
          {notice ? (
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-xs text-emerald-300">{notice}</p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <button
              className="rounded-lg bg-[#d6ad56] px-4 py-2 text-xs font-semibold text-[#141310] disabled:opacity-50"
              disabled={saving || pendingChanges.length === 0}
              onClick={() => void apply()}
              type="button"
            >
              {saving ? "در حال ذخیره…" : "تأیید و ذخیره"}
            </button>
            <button
              className="rounded-lg border border-white/10 px-4 py-2 text-xs text-[#c5c1b6] disabled:opacity-50"
              disabled={saving || pendingChanges.length === 0}
              onClick={revert}
              type="button"
            >
              بازگشت به تم ذخیره‌شده
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
