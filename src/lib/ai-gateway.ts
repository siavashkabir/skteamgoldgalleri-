import "server-only";

import type { AiProviderKind } from "@/lib/ai-store";

export type ChatRole = "system" | "user" | "assistant";

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export type GenerateOptions = {
  temperature?: number;
  maxTokens?: number;
};

export type GenerateResult = {
  content: string;
  provider: string;
  model: string;
};

export type SectionGenerateResult = GenerateResult & {
  source: "section" | "fallback";
};

export type AiGatewayErrorCode = "ALL_PROVIDERS_FAILED" | "INVALID_REQUEST";

export class AiGatewayError extends Error {
  code: AiGatewayErrorCode;
  attempts: number;
  constructor(code: AiGatewayErrorCode, message: string, attempts = 0) {
    super(message);
    this.name = "AiGatewayError";
    this.code = code;
    this.attempts = attempts;
  }
}

type ResolvedProvider = {
  provider: string;
  kind: AiProviderKind;
  baseUrl: string;
  model: string;
  apiKey: string;
};

async function loadProvidersForTenant(tenantId: string): Promise<ResolvedProvider[]> {
  const { getProviderRows, findProviderDefinition } = await import("@/lib/ai-store");
  const rows = await getProviderRows(tenantId);
  const providers: ResolvedProvider[] = [];

  for (const row of rows) {
    if (!row.enabled || !row.apiKey) continue;
    const definition = findProviderDefinition(row.provider);
    if (!definition) continue;
    providers.push({
      provider: row.provider,
      kind: definition.kind,
      baseUrl: row.baseUrl || definition.baseUrl,
      model: row.model || definition.defaultModel,
      apiKey: row.apiKey,
    });
  }

  if (providers.length > 0) return providers;

  // Server-side fallback for deployments that keep a single key in the worker
  // environment instead of the per-tenant rows in Supabase.
  if (process.env.GROQ_API_KEY) {
    providers.push({
      provider: "groq",
      kind: "openai",
      baseUrl: "https://api.groq.com/openai/v1",
      model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
      apiKey: process.env.GROQ_API_KEY,
    });
  }
  if (process.env.OPENAI_API_KEY) {
    providers.push({
      provider: "openai",
      kind: "openai",
      baseUrl: "https://api.openai.com/v1",
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      apiKey: process.env.OPENAI_API_KEY,
    });
  }
  if (process.env.OPENROUTER_API_KEY) {
    providers.push({
      provider: "openrouter",
      kind: "openai",
      baseUrl: "https://openrouter.ai/api/v1",
      model: process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini",
      apiKey: process.env.OPENROUTER_API_KEY,
    });
  }
  if (process.env.ANTHROPIC_API_KEY) {
    providers.push({
      provider: "anthropic",
      kind: "anthropic",
      baseUrl: "https://api.anthropic.com/v1",
      model: process.env.ANTHROPIC_MODEL || "claude-3-5-haiku-20241022",
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
  }
  return providers;
}

async function callOpenAICompatible(
  baseUrl: string,
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  options: GenerateOptions,
  extraHeaders: Record<string, string> = {},
): Promise<string> {
  const endpoint = `${baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens ?? 800,
    }),
  });
  if (!res.ok) {
    throw new Error(`Provider ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Empty response from provider");
  }
  return content;
}

async function callAnthropic(
  baseUrl: string,
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  options: GenerateOptions,
): Promise<string> {
  const system = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const convo = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role, content: m.content }));
  const res = await fetch(`${baseUrl.replace(/\/+$/, "")}/messages`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model,
      system: system || undefined,
      messages: convo,
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens ?? 800,
    }),
  });
  if (!res.ok) {
    throw new Error(`Anthropic ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const data = (await res.json()) as { content?: Array<{ text?: string }> };
  const text = data.content?.[0]?.text;
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Empty response from Anthropic");
  }
  return text;
}

async function callGoogle(
  baseUrl: string,
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  options: GenerateOptions,
): Promise<string> {
  const system = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));
  const url = `${baseUrl.replace(/\/+$/, "")}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents,
      systemInstruction: system ? { parts: [{ text: system }] } : undefined,
      generationConfig: {
        temperature: options.temperature ?? 0.3,
        maxOutputTokens: options.maxTokens ?? 800,
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Google ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Empty response from Google");
  }
  return text;
}

async function callProvider(
  provider: ResolvedProvider,
  messages: ChatMessage[],
  options: GenerateOptions,
): Promise<string> {
  if (provider.kind === "anthropic") {
    return callAnthropic(provider.baseUrl, provider.apiKey, provider.model, messages, options);
  }
  if (provider.kind === "google") {
    return callGoogle(provider.baseUrl, provider.apiKey, provider.model, messages, options);
  }
  const extraHeaders: Record<string, string> =
    provider.provider === "openrouter"
      ? { "HTTP-Referer": "https://skteam.ir", "X-Title": "SK Team Platform" }
      : {};
  return callOpenAICompatible(
    provider.baseUrl,
    provider.apiKey,
    provider.model,
    messages,
    options,
    extraHeaders,
  );
}

export async function generateWithFallback(
  tenantId: string,
  messages: ChatMessage[],
  options: GenerateOptions = {},
): Promise<GenerateResult> {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new AiGatewayError("INVALID_REQUEST", "پیام‌ها خالی هستند.");
  }

  const providers = await loadProvidersForTenant(tenantId);
  if (providers.length === 0) {
    throw new AiGatewayError(
      "ALL_PROVIDERS_FAILED",
      "هیچ سرویس‌دهنده هوش مصنوعی فعالی برای این فروشگاه تنظیم نشده است.",
      0,
    );
  }

  let lastError: unknown = null;
  let attempts = 0;
  for (const provider of providers) {
    attempts++;
    try {
      const content = await callProvider(provider, messages, options);
      return { content, provider: provider.provider, model: provider.model };
    } catch (err) {
      lastError = err;
    }
  }

  const detail = lastError instanceof Error ? lastError.message : "unknown error";
  throw new AiGatewayError(
    "ALL_PROVIDERS_FAILED",
    `همه سرویس‌دهنده‌ها ناموفق بودند: ${detail}`,
    attempts,
  );
}

/**
 * Generates content with the model that the master admin picked for a section;
 * when that model is missing or fails, it falls back to the tenant provider list
 * so the panel always gets an answer (flagged with `source: "fallback"`).
 */
export async function generateForSection(
  tenantId: string,
  section: string,
  messages: ChatMessage[],
  options: GenerateOptions = {},
): Promise<SectionGenerateResult> {
  const { getSectionSettings, getProviderRows, findProviderDefinition } = await import(
    "@/lib/ai-store"
  );
  const [settings, rows] = await Promise.all([
    getSectionSettings(tenantId),
    getProviderRows(tenantId),
  ]);
  const setting = settings.find((item) => item.section === section);

  if (setting) {
    const definition = findProviderDefinition(setting.provider);
    const row = rows.find(
      (item) => item.provider === setting.provider && item.enabled && item.apiKey,
    );
    if (definition && row) {
      const model = setting.model || row.model || definition.defaultModel;
      try {
        const content = await callProvider(
          {
            provider: row.provider,
            kind: definition.kind,
            baseUrl: row.baseUrl || definition.baseUrl,
            model,
            apiKey: row.apiKey,
          },
          messages,
          options,
        );
        return { content, provider: row.provider, model, source: "section" };
      } catch (error) {
        console.error(`AI section ${section} failed on ${row.provider}`, error);
      }
    }
  }

  const result = await generateWithFallback(tenantId, messages, options);
  return { ...result, source: "fallback" };
}
