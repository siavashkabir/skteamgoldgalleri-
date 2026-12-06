"use client";

import { useState } from "react";

type Provider = {
  id: "groq" | "mistral" | "openrouter" | "custom";
  label: string;
  baseUrl: string;
  model: string;
  priority: number;
  enabled: boolean;
  hasKey: boolean;
  lastPingAt: string | null;
  lastPingOk: boolean | null;
  lastPingError: string | null;
};

export default function ProviderSettings({
  initialProviders,
}: {
  initialProviders: Provider[];
}) {
  const [providers, setProviders] = useState(initialProviders);
  return (
    <div className="mt-7 grid gap-5 xl:grid-cols-3">
      {providers.map((provider) => (
        <ProviderCard
          key={provider.id}
          onSaved={(updated) =>
            setProviders((current) =>
              current.map((item) => (item.id === updated.id ? updated : item)),
            )
          }
          provider={provider}
        />
      ))}
    </div>
  );
}

function ProviderCard({
  provider,
  onSaved,
}: {
  provider: Provider;
  onSaved: (provider: Provider) => void;
}) {
  const [enabled, setEnabled] = useState(provider.enabled);
  const [baseUrl, setBaseUrl] = useState(provider.baseUrl);
  const [model, setModel] = useState(provider.model);
  const [priority, setPriority] = useState(provider.priority);
  const [apiKey, setApiKey] = useState("");
  const [pending, setPending] = useState<"save" | "ping" | null>(null);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  async function request(path: string, options: RequestInit) {
    const response = await fetch(path, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "عملیات انجام نشد.");
    return data;
  }

  async function ping() {
    setPending("ping");
    setMessage("");
    setFailed(false);
    try {
      const result = await request("/api/ai/ping", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: provider.id,
          apiKey,
          baseUrl,
          model,
        }),
      });
      setMessage(`اتصال موفق (${result.latencyMs} میلی‌ثانیه)`);
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : "آزمون اتصال ناموفق بود.");
    } finally {
      setPending(null);
    }
  }

  async function save() {
    setPending("save");
    setMessage("");
    setFailed(false);
    try {
      const result = await request("/api/ai/providers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: provider.id,
          apiKey,
          baseUrl,
          model,
          priority,
          enabled,
        }),
      });
      const updated = result.providers.find(
        (item: Provider) => item.id === provider.id,
      ) as Provider | undefined;
      if (updated) onSaved(updated);
      setApiKey("");
      setMessage("تنظیمات ذخیره شد.");
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : "ذخیره تنظیمات ناموفق بود.");
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#171716] p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">{provider.label}</h2>
        <label className="flex items-center gap-2 text-xs text-[#bdb9ad]">
          فعال
          <input
            checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)}
            type="checkbox"
          />
        </label>
      </div>
      <label className="mt-5 block text-xs text-[#aaa79b]">
        کلید API {provider.hasKey ? "(ذخیره شده؛ برای تعویض وارد کنید)" : ""}
        <input
          autoComplete="off"
          className={inputClass}
          dir="ltr"
          onChange={(event) => setApiKey(event.target.value)}
          placeholder="sk-..."
          type="password"
          value={apiKey}
        />
      </label>
      <label className="mt-3 block text-xs text-[#aaa79b]">
        مدل
        <input
          className={inputClass}
          dir="ltr"
          onChange={(event) => setModel(event.target.value)}
          value={model}
        />
      </label>
      <label className="mt-3 block text-xs text-[#aaa79b]">
        نشانی OpenAI-compatible
        <input
          className={inputClass}
          dir="ltr"
          onChange={(event) => setBaseUrl(event.target.value)}
          type="url"
          value={baseUrl}
        />
      </label>
      <label className="mt-3 block text-xs text-[#aaa79b]">
        اولویت (عدد کمتر زودتر)
        <input
          className={inputClass}
          min="0"
          max="999"
          onChange={(event) => setPriority(Number(event.target.value))}
          type="number"
          value={priority}
        />
      </label>
      <div className="mt-5 flex gap-2">
        <button
          className="rounded-xl bg-[#d6ad56] px-4 py-2 text-xs font-semibold text-[#211a0d] disabled:opacity-50"
          disabled={pending !== null}
          onClick={() => void save()}
          type="button"
        >
          {pending === "save" ? "ذخیره…" : "ذخیره"}
        </button>
        <button
          className="rounded-xl border border-white/10 px-4 py-2 text-xs disabled:opacity-50"
          disabled={pending !== null || (!provider.hasKey && !apiKey)}
          onClick={() => void ping()}
          type="button"
        >
          {pending === "ping" ? "آزمایش…" : "آزمایش اتصال"}
        </button>
      </div>
      {provider.lastPingAt ? (
        <p className="mt-3 text-[11px] text-white/45">
          آخرین آزمون: {provider.lastPingAt} (
          {provider.lastPingOk ? "موفق" : provider.lastPingError || "ناموفق"})
        </p>
      ) : null}
      {message ? (
        <p
          className={`mt-3 text-xs ${failed ? "text-red-300" : "text-emerald-300"}`}
          role={failed ? "alert" : "status"}
        >
          {message}
        </p>
      ) : null}
    </section>
  );
}

const inputClass =
  "mt-2 h-10 w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 text-xs outline-none focus:border-[#d6ad56]/60";
