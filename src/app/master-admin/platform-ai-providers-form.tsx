"use client";

import { useActionState, useState } from "react";
import {
  pingPlatformAiProviderById,
  savePlatformAiProviders,
  type TenantActionState,
} from "./actions";

type ProviderKey = "groq" | "mistral" | "openrouter";

export type PlatformProviderRow = {
  provider: ProviderKey;
  label: string;
  model: string;
  priority: number;
  enabled: boolean;
  hasKey: boolean;
  backupKeyCount: number;
};

const initialState: TenantActionState = {};

export default function PlatformAiProvidersForm({
  providers,
}: {
  providers: PlatformProviderRow[];
}) {
  const [state, action, pending] = useActionState(savePlatformAiProviders, initialState);
  const [rows, setRows] = useState(providers);
  const [keys, setKeys] = useState<Partial<Record<ProviderKey, string>>>({});
  const [pinging, setPinging] = useState<ProviderKey | null>(null);
  const [messages, setMessages] = useState<
    Partial<Record<ProviderKey, { ok: boolean; message: string }>>
  >({});

  function update(provider: ProviderKey, patch: Partial<PlatformProviderRow>) {
    setRows((current) =>
      current.map((row) => (row.provider === provider ? { ...row, ...patch } : row)),
    );
  }

  async function ping(row: PlatformProviderRow) {
    setPinging(row.provider);
    setMessages((current) => ({ ...current, [row.provider]: undefined }));
    try {
      const result = await pingPlatformAiProviderById({
        provider: row.provider,
        apiKey: keys[row.provider] ?? "",
        model: row.model,
      });
      setMessages((current) => ({ ...current, [row.provider]: result }));
    } finally {
      setPinging(null);
    }
  }

  return (
    <form action={action} className="rounded-2xl border border-white/[0.07] bg-[#171716] p-5 sm:p-6">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-[#e9e5db]">کلید و مدل سرویس‌دهنده‌های دیگر</h3>
        <p className="mt-1 text-xs leading-5 text-[#858378]">
          هر سرویس کلید و مدل خودش را دارد. اولویت ۱ اول امتحان می‌شود و اگر پاسخ نداد،
          سرویس بعدی امتحان می‌شود. مدل دستیار مستر جدا از این کلیدها و مدل‌ها انتخاب می‌شود.
        </p>
      </div>

      <div className="space-y-3">
        {rows.map((row) => (
          <div
            className="grid gap-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 sm:grid-cols-2 xl:grid-cols-[6rem_minmax(7rem,.7fr)_minmax(10rem,1fr)_minmax(9rem,1fr)_7rem_7rem]"
            key={row.provider}
          >
            <label className="flex items-center gap-2">
              <input
                aria-label={`فعال‌سازی ${row.label}`}
                checked={row.enabled}
                name={`platform_${row.provider}_enabled`}
                onChange={(event) => update(row.provider, { enabled: event.target.checked })}
                type="checkbox"
              />
              <span className="text-xs text-[#aaa79b] xl:hidden">فعال</span>
            </label>
            <div className="min-w-0 self-center font-medium text-[#e5e0d4]">{row.label}</div>
            <label className="min-w-0">
              <span className="mb-1 block text-xs text-[#aaa79b] xl:hidden">API Key</span>
              <input
                autoComplete="off"
                className={inputClass}
                dir="ltr"
                maxLength={500}
                name={`platform_${row.provider}_api_key`}
                onChange={(event) =>
                  setKeys((current) => ({ ...current, [row.provider]: event.target.value }))
                }
                placeholder={row.hasKey ? "کلید قبلی حفظ می‌شود" : "کلید سرویس"}
                type="password"
                value={keys[row.provider] ?? ""}
              />
            </label>
            <label className="min-w-0">
              <span className="mb-1 block text-xs text-[#aaa79b] xl:hidden">مدل</span>
              <input
                className={inputClass}
                dir="ltr"
                maxLength={200}
                name={`platform_${row.provider}_model`}
                onChange={(event) => update(row.provider, { model: event.target.value })}
                required={row.enabled}
                value={row.model}
              />
            </label>
            <label className="min-w-0">
              <span className="mb-1 block text-xs text-[#aaa79b] xl:hidden">اولویت</span>
              <input
                aria-label="عدد اولویت"
                className={`${inputClass} text-center`}
                dir="ltr"
                max={99}
                min={1}
                name={`platform_${row.provider}_priority`}
                onChange={(event) =>
                  update(row.provider, { priority: Number(event.target.value) || 1 })
                }
                type="number"
                value={row.priority}
              />
            </label>
            <div className="min-w-0">
              <button
                className="h-9 w-full rounded-lg border border-[#d6ad56]/30 px-3 text-xs text-[#e2c16d] hover:bg-[#d6ad56]/10 disabled:opacity-50"
                disabled={pinging !== null || (!keys[row.provider] && !row.hasKey)}
                onClick={() => void ping(row)}
                type="button"
              >
                {pinging === row.provider ? "در حال آزمون…" : "آزمون"}
              </button>
              {messages[row.provider] ? (
                <p
                  className={`mt-2 text-[11px] leading-4 ${messages[row.provider]?.ok ? "text-emerald-300" : "text-red-300"}`}
                >
                  {messages[row.provider]?.message}
                </p>
              ) : null}
            </div>
            <label className="min-w-0 sm:col-span-2 xl:col-span-6">
              <span className="mb-1 block text-xs text-[#aaa79b]">
                کلیدهای پشتیبان (هر خط یک کلید
                {row.backupKeyCount ? ` — ${row.backupKeyCount} کلید ذخیره شده` : ""})
              </span>
              <textarea
                className={textareaClass}
                dir="ltr"
                maxLength={4000}
                name={`platform_${row.provider}_backup_keys`}
                placeholder="اختیاری: اگر کلید اصلی از کار افتاد، این کلیدها به ترتیب امتحان میشوند"
                rows={2}
              />
            </label>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button className={buttonClass} disabled={pending} type="submit">
          {pending ? "در حال ذخیره…" : "ذخیره کلیدها و مدل‌ها"}
        </button>
        {state.error || state.success ? (
          <p
            className={`text-sm ${state.error ? "text-red-300" : "text-emerald-300"}`}
            role={state.error ? "alert" : "status"}
          >
            {state.error ?? state.success}
          </p>
        ) : null}
      </div>
    </form>
  );
}

const inputClass =
  "h-9 w-full rounded-lg border border-white/[0.09] bg-[#10100f] px-2.5 text-xs text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60";
const textareaClass =
  "w-full rounded-lg border border-white/[0.09] bg-[#10100f] px-2.5 py-2 text-xs text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60";
const buttonClass =
  "h-11 rounded-xl bg-[#d6ad56] px-4 text-sm font-semibold text-[#211a0d] disabled:opacity-60";
