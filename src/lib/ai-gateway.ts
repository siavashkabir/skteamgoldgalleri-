import "server-only";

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
  model: string;
  apiKey: string;
};

const DEFAULT_MODELS: Record<string, string> = {
  openai: "gpt-4o-mini",
  openrouter: "openai/gpt-4o-mini",
  anthropic: "claude-3-5-haiku-20241022",
  google: "gemini-1.5-flash",
  groq: "llama-3.3-70b-versatile",
  deepseek: "deepseek-chat",
};

function defaultModelFor(provider: string): string {
  return DEFAULT_MODELS[provider] ?? "gpt-4o-mini";
}

async function loadProvidersForTenant(tenantId: string): Promise<ResolvedProvider[]> {
  const { db } = await import("@/lib/db");
  let rows: Array<Record<string, unknown>> = [];
  try {
    const result = await db.execute({
      sql: `SELECT provider, api_key_encrypted, model, priority
            FROM ai_providers
            WHERE tenant_id = ? AND enabled = 1
            ORDER BY priority ASC`,
      args: [tenantId],
    });
    rows = result.rows as Array<Record<string, unknown>>;
  } catch {
    rows = [];
  }

  const providers: ResolvedProvider[] = [];
  for (const row of rows) {
    const provider = typeof row.provider === "string" ? row.provider : "";
    if (!provider) continue;
    const apiKey = typeof row.api_key_encrypted === "string" ? row.api_key_encrypted.trim() : "";
    if (!apiKey) continue;
    const model = typeof row.model === "string" && row.model.trim() ? row.model.trim() : defaultModelFor(provider);
    providers.push({ provider, model, apiKey });
  }

  if (providers.length > 0) return providers;

  if (process.env.OPENAI_API_KEY) {
    providers.push({
      provider: "openai",
      model: process.env.OPENAI_MODEL || defaultModelFor("openai"),
      apiKey: process.env.OPENAI_API_KEY,
    });
  }
  if (process.env.OPENROUTER_API_KEY) {
    providers.push({
      provider: "openrouter",
      model: process.env.OPENROUTER_MODEL || defaultModelFor("openrouter"),
      apiKey: process.env.OPENROUTER_API_KEY,
    });
  }
  if (process.env.ANTHROPIC_API_KEY) {
    providers.push({
      provider: "anthropic",
      model: process.env.ANTHROPIC_MODEL || defaultModelFor("anthropic"),
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
  }
  return providers;
}

async function callOpenAICompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  messages: ChatMessage[],
  options: GenerateOptions,
  extraHeaders: Record<string, string> = {},
): Promise<string> {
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
  const res = await fetch("https://api.anthropic.com/v1/messages", {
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
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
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
  p: ResolvedProvider,
  messages: ChatMessage[],
  options: GenerateOptions,
): Promise<string> {
  switch (p.provider) {
    case "openai":
      return callOpenAICompatible("https://api.openai.com/v1/chat/completions", p.apiKey, p.model, messages, options);
    case "openrouter":
      return callOpenAICompatible(
        "https://openrouter.ai/api/v1/chat/completions",
        p.apiKey,
        p.model,
        messages,
        options,
        { "HTTP-Referer": "https://skteam.ir", "X-Title": "SK Team Platform" },
      );
    case "groq":
      return callOpenAICompatible("https://api.groq.com/openai/v1/chat/completions", p.apiKey, p.model, messages, options);
    case "deepseek":
      return callOpenAICompatible("https://api.deepseek.com/v1/chat/completions", p.apiKey, p.model, messages, options);
    case "anthropic":
      return callAnthropic(p.apiKey, p.model, messages, options);
    case "google":
      return callGoogle(p.apiKey, p.model, messages, options);
    default:
      throw new Error(`Unsupported provider: ${p.provider}`);
  }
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
  for (const p of providers) {
    attempts++;
    try {
      const content = await callProvider(p, messages, options);
      return { content, provider: p.provider, model: p.model };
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
