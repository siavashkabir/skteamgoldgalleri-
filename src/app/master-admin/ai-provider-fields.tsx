"use client";

import { useState } from "react";
import {
  DEFAULT_TENANT_AI_PROVIDERS,
  TENANT_AI_PROVIDER_LABELS,
  type TenantAiProvider,
  type TenantAiProviderId,
} from "@/lib/tenant-ai";
import { pingTenantAiProvider } from "./actions";

const inputClass =
  "h-10 w-full rounded-lg border border-white/10 bg-[#10100f] px-3 text-xs text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60";

export default function AiProviderFields({
  defaultValue = DEFAULT_TENANT_AI_PROVIDERS,
  tenantId,
}: {
  defaultValue?: TenantAiProvider[];
  tenantId?: string;
}) {
  const normalized = new Map(defaultValue.map((item) => [item.provider, item]));
  const [providers, setProviders] = useState(
    DEFAULT_TENANT_AI_PROVIDERS.map((item) => normalized.get(item.provider) ?? item),
  );
  const [pinging, setPinging] = useState<TenantAiProviderId | null>(null);
  const [pingMessages, setPingMessages] = useState<
    Partial<Record<TenantAiProviderId, { ok: boolean; message: string }>>
  >({});

  function updateProvider(
    provider: TenantAiProviderId,
    patch: Partial<TenantAiProvider>,
  ) {
    setProviders((current) =>
      current.map((item) => item.provider === provider ? { ...item, ...patch } : item),
    );
  }

  function move(provider: TenantAiProviderId, direction: -1 | 1) {
    setProviders((current) => {
      const sorted = [...current].sort((a, b) => a.priority - b.priority);
      const index = sorted.findIndex((item) => item.provider === provider);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= sorted.length) return current;
      const next = [...sorted];
      [next[index], next[target]] = [next[target], next[index]];
      return next.map((item, order) => ({ ...item, priority: order + 1 }));
    });
  }

  async function ping(provider: TenantAiProvider) {
    setPinging(provider.provider);
    setPingMessages((current) => ({ ...current, [provider.provider]: undefined }));
    try {
      const result = await pingTenantAiProvider({
        provider: provider.provider,
        apiKey: provider.apiKey,
        model: provider.model,
        tenantId,
      });
      setPingMessages((current) => ({
        ...current,
        [provider.provider]: result,
      }));
    } finally {
      setPinging(null);
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-[#e2c16d]">سرویس‌دهنده‌های هوش مصنوعی</h3>
        <p className="mt-1 text-xs leading-5 text-[#8f8c81]">
          اولویت ۱ ابتدا استفاده می‌شود. فقط سرویس‌دهنده‌های دارای کلید معتبر را فعال کنید.
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
        <table className="w-full min-w-[760px] text-right text-xs">
          <thead className="bg-white/[0.04] text-[#aaa79b]">
            <tr>
              <th className="p-3 font-medium">فعال</th>
              <th className="p-3 font-medium">سرویس</th>
              <th className="p-3 font-medium">API Key</th>
              <th className="p-3 font-medium">مدل</th>
              <th className="p-3 font-medium">اولویت</th>
              <th className="p-3 font-medium">اتصال</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.06]">
            {providers
              .slice()
              .sort((a, b) => a.priority - b.priority)
              .map((provider) => (
                <tr key={provider.provider}>
                  <td className="p-3">
                    <input
                      aria-label={`فعال‌سازی ${TENANT_AI_PROVIDER_LABELS[provider.provider]}`}
                      checked={provider.enabled}
                      name={`ai_${provider.provider}_enabled`}
                      onChange={(event) => updateProvider(provider.provider, { enabled: event.target.checked })}
                      type="checkbox"
                    />
                  </td>
                  <td className="p-3 font-medium text-[#e5e0d4]">
                    {TENANT_AI_PROVIDER_LABELS[provider.provider]}
                  </td>
                  <td className="min-w-48 p-3">
                    <input
                      autoComplete="off"
                      className={inputClass}
                      dir="ltr"
                      maxLength={500}
                      name={`ai_${provider.provider}_api_key`}
                      onChange={(event) => updateProvider(provider.provider, { apiKey: event.target.value })}
                      placeholder={provider.hasKey ? "کلید قبلی حفظ می‌شود" : "sk-..."}
                      type="password"
                      value={provider.apiKey}
                    />
                    <input
                      name={`ai_${provider.provider}_has_key`}
                      type="hidden"
                      value={provider.hasKey ? "1" : "0"}
                    />
                  </td>
                  <td className="min-w-52 p-3">
                    <input
                      className={inputClass}
                      dir="ltr"
                      maxLength={200}
                      name={`ai_${provider.provider}_model`}
                      onChange={(event) => updateProvider(provider.provider, { model: event.target.value })}
                      required={provider.enabled}
                      value={provider.model}
                    />
                  </td>
                  <td className="p-3">
                    <div className="flex items-center gap-1" dir="ltr">
                      <button
                        aria-label="افزایش اولویت"
                        className="h-9 w-8 rounded-lg border border-white/10 text-[#d6ad56] hover:bg-white/[0.06]"
                        onClick={() => move(provider.provider, -1)}
                        type="button"
                      >
                        ↑
                      </button>
                      <input
                        aria-label="عدد اولویت"
                        className={`${inputClass} w-12 px-1 text-center`}
                        max={99}
                        min={1}
                        name={`ai_${provider.provider}_priority`}
                        onChange={(event) => updateProvider(provider.provider, { priority: Number(event.target.value) || 1 })}
                        type="number"
                        value={provider.priority}
                      />
                      <button
                        aria-label="کاهش اولویت"
                        className="h-9 w-8 rounded-lg border border-white/10 text-[#d6ad56] hover:bg-white/[0.06]"
                        onClick={() => move(provider.provider, 1)}
                        type="button"
                      >
                        ↓
                      </button>
                    </div>
                  </td>
                  <td className="p-3">
                    <button
                      className="h-9 rounded-lg border border-[#d6ad56]/30 px-3 text-[#e2c16d] hover:bg-[#d6ad56]/10 disabled:opacity-50"
                      disabled={(!provider.apiKey && !provider.hasKey) || pinging !== null}
                      onClick={() => void ping(provider)}
                      type="button"
                    >
                      {pinging === provider.provider ? "در حال Ping..." : "Ping"}
                    </button>
                    {pingMessages[provider.provider] ? (
                      <p className={`mt-2 max-w-36 leading-4 ${pingMessages[provider.provider]?.ok ? "text-emerald-300" : "text-red-300"}`}>
                        {pingMessages[provider.provider]?.message}
                      </p>
                    ) : null}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
