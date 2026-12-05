"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_MENU_SETTINGS,
  MENU_ITEM_IDS,
  MENU_ITEM_LABELS,
  type MenuItemId,
  type MenuSettings,
} from "@/lib/tenant-menu";
import { loadTenantMenu, resetTenantMenu, saveTenantMenu } from "./tenant-menu-actions";

type Patch = {
  reply: string;
  display: {
    templateId?: string;
    heroTitle?: string;
    heroSubtitle?: string;
    description?: string;
  };
  menu: { order?: MenuItemId[]; hidden?: MenuItemId[]; labels?: Record<string, string> };
  changes: string[];
  provider?: string;
  model?: string;
  error?: string;
};

const INPUT =
  "rounded-lg border border-white/10 bg-[#10100f] px-3 py-2 text-sm outline-none focus:border-[#d6ad56]/60";

const SUGGESTIONS = [
  "منو را طوری بچین که مقالات و ریلز بعد از محصولات باشند و سفارش اختصاصی پنهان شود",
  "برای این فروشگاه منوی مینیمال بساز؛ فقط محصولات، مقالات و تماس",
  "عنوان و زیرعنوان ویترین را جذاب‌تر کن و قالب را لوکس بگذار",
];

export default function TenantLayoutAssistant({ tenantId }: { tenantId: string }) {
  const [instruction, setInstruction] = useState("");
  const [menu, setMenu] = useState<MenuSettings>(DEFAULT_MENU_SETTINGS);
  const [busy, setBusy] = useState(false);
  const [savingMenu, setSavingMenu] = useState(false);
  const [patch, setPatch] = useState<Patch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void loadTenantMenu(tenantId)
      .then((value) => {
        if (alive) setMenu(value);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [tenantId]);

  const send = useCallback(async () => {
    if (!instruction.trim() || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    setPatch(null);
    try {
      const response = await fetch("/api/master/tenant-layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId, instruction: instruction.trim() }),
      });
      const data = (await response.json()) as Patch;
      if (!response.ok) throw new Error(data.error ?? "دستیار پاسخ نداد.");
      setPatch(data);
      setMenu((current) => ({
        order: data.menu.order ?? current.order,
        hidden: data.menu.hidden ?? current.hidden,
        labels: { ...current.labels, ...(data.menu.labels ?? {}) },
      }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "دستیار پاسخ نداد.");
    } finally {
      setBusy(false);
    }
  }, [busy, instruction, tenantId]);

  const applyToForm = useCallback(() => {
    const form = document.querySelector<HTMLFormElement>("form");
    if (!form) return;
    const set = (name: string, value?: string) => {
      if (!value) return;
      const field = form.elements.namedItem(name);
      if (
        field instanceof HTMLInputElement ||
        field instanceof HTMLTextAreaElement ||
        field instanceof HTMLSelectElement
      ) {
        field.value = value;
        field.dispatchEvent(new Event("input", { bubbles: true }));
      }
    };
    set("template_id", patch?.display.templateId);
    set("hero_title", patch?.display.heroTitle);
    set("hero_subtitle", patch?.display.heroSubtitle);
    set("description", patch?.display.description);
    setNotice("پیشنهاد در فرم نوشته شد و چیدمان منو ذخیره شد؛ برای بقیهٔ فیلدها «ذخیره اطلاعات» را بزنید.");
  }, [patch]);

  const saveMenuOnly = useCallback(async () => {
    setSavingMenu(true);
    setError(null);
    try {
      const result = await saveTenantMenu(tenantId, menu);
      if (result.error) throw new Error(result.error);
      setNotice("چیدمان منو ذخیره شد.");
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "ذخیرهٔ منو انجام نشد.");
      return false;
    } finally {
      setSavingMenu(false);
    }
  }, [menu, tenantId]);

  const move = useCallback((id: MenuItemId, direction: -1 | 1) => {
    setMenu((current) => {
      const order = [...current.order];
      const index = order.indexOf(id);
      const next = index + direction;
      if (index === -1 || next < 0 || next >= order.length) return current;
      [order[index], order[next]] = [order[next], order[index]];
      return { ...current, order };
    });
  }, []);

  return (
    <section className="rounded-xl border border-[#d6ad56]/20 bg-[#d6ad56]/[0.03] p-4 sm:col-span-2">
      <h3 className="text-sm font-semibold text-[#e2c16d]">چیدمان و نمایش با هوش مصنوعی</h3>
      <p className="mt-1 text-xs leading-6 text-[#a9a69a]">
        با یک جمله بگویید منو و نمایش چطور باشد؛ پیشنهاد را می‌بینید و فقط با تایید شما اعمال می‌شود.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((item) => (
          <button
            className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] text-[#b8b4a8] hover:bg-white/[0.05]"
            key={item}
            onClick={() => setInstruction(item)}
            type="button"
          >
            {item}
          </button>
        ))}
      </div>

      <textarea
        className={`${INPUT} mt-3 min-h-[4.5rem] w-full leading-7`}
        maxLength={1500}
        onChange={(event) => setInstruction(event.target.value)}
        placeholder="مثال: منو را ساده کن و فقط محصولات، مقالات و تماس بماند؛ ریلز بعد از مقالات باشد."
        value={instruction}
      />

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          className="rounded-lg bg-[#d6ad56] px-3 py-2 text-xs font-semibold text-[#141310] disabled:opacity-50"
          disabled={busy || !instruction.trim()}
          onClick={() => void send()}
          type="button"
        >
          {busy ? "در حال ساخت پیشنهاد…" : "پیشنهاد بده"}
        </button>
        <button
          className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#c5c1b6] disabled:opacity-50"
          disabled={savingMenu}
          onClick={() => void saveMenuOnly()}
          type="button"
        >
          {savingMenu ? "…" : "ذخیرهٔ چیدمان منو"}
        </button>
        <button
          className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#c5c1b6]"
          onClick={() => {
            void resetTenantMenu(tenantId).then(() => setMenu(DEFAULT_MENU_SETTINGS));
          }}
          type="button"
        >
          چیدمان پیش‌فرض
        </button>
      </div>

      {error ? (
        <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-300" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-xs text-emerald-300">
          {notice}
        </p>
      ) : null}

      {patch ? (
        <div className="mt-3 rounded-lg border border-white/[0.08] bg-[#10100f] p-3">
          <p className="text-xs leading-6 text-[#ded3b4]">{patch.reply}</p>
          {patch.changes.length ? (
            <ul className="mt-2 space-y-1 text-[11px] text-[#a9a69a]">
              {patch.changes.map((change) => (
                <li key={change}>• {change}</li>
              ))}
            </ul>
          ) : null}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button
              className="rounded-lg bg-[#d6ad56] px-3 py-2 text-xs font-semibold text-[#141310]"
              onClick={() => {
                void saveMenuOnly().then((ok) => {
                  if (ok) applyToForm();
                });
              }}
              type="button"
            >
              اعمال روی فرم
            </button>
            {patch.provider ? (
              <span className="text-[10px] text-[#77766e]">
                {patch.provider}
                {patch.model ? ` · ${patch.model}` : ""}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-4">
        <p className="mb-2 text-xs text-[#c5c1b6]">ترتیب فعلی منو (قابل تغییر با دست)</p>
        <ul className="space-y-1">
          {MENU_ITEM_IDS.map((id) => {
            const position = menu.order.indexOf(id);
            const hidden = menu.hidden.includes(id);
            return (
              <li
                className="flex flex-wrap items-center gap-2 rounded-lg border border-white/[0.07] bg-[#10100f] px-2 py-1.5 text-xs"
                key={id}
              >
                <span className="w-6 text-[#77766e]">{position + 1}</span>
                <span className="min-w-24 text-[#e8e3d6]">{MENU_ITEM_LABELS[id]}</span>
                <input
                  className="h-8 w-36 rounded-lg border border-white/10 bg-[#151514] px-2 text-xs"
                  maxLength={24}
                  onChange={(event) =>
                    setMenu((current) => ({
                      ...current,
                      labels: { ...current.labels, [id]: event.target.value },
                    }))
                  }
                  placeholder="برچسب منو"
                  value={menu.labels[id] ?? ""}
                />
                <button
                  className="rounded border border-white/10 px-2 py-1 text-[11px] text-[#b8b4a8]"
                  onClick={() => move(id, -1)}
                  type="button"
                >
                  ↑
                </button>
                <button
                  className="rounded border border-white/10 px-2 py-1 text-[11px] text-[#b8b4a8]"
                  onClick={() => move(id, 1)}
                  type="button"
                >
                  ↓
                </button>
                <label className="ml-auto flex items-center gap-1.5 text-[11px] text-[#9c9a90]">
                  <input
                    checked={hidden}
                    onChange={(event) =>
                      setMenu((current) => ({
                        ...current,
                        hidden: event.target.checked
                          ? [...current.hidden, id]
                          : current.hidden.filter((item) => item !== id),
                      }))
                    }
                    type="checkbox"
                  />
                  پنهان
                </label>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
