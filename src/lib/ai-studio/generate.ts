import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase";
import { findProviderDefinition, getProviderRows } from "@/lib/ai-store";
import { findSection, type AgentConfig } from "./catalog";

export type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

export type ContentResult = {
  content: string;
  provider: string;
  model: string;
};

type Conn = {
  provider: string;
  model: string;
  apiKey: string;
  baseUrl: string;
  kind: "openai" | "anthropic" | "google";
};

const ENV_KEYS: Record<string, string> = {
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  google: "GOOGLE_API_KEY",
  groq: "GROQ_API_KEY",
  mistral: "MISTRAL_API_KEY",
  deepseek: "DEEPSEEK_API_KEY",
  openrouter: "OPENROUTER_API_KEY",
};

function fromEnv(provider: string, model: string): Conn | null {
  const def = findProviderDefinition(provider);
  const envName = ENV_KEYS[provider];
  const apiKey = envName ? (process.env[envName] ?? "").trim() : "";
  if (!def || !apiKey) return null;
  return {
    provider,
    model: model || def.defaultModel,
    apiKey,
    baseUrl: def.baseUrl.replace(/\/+$/, ""),
    kind: def.kind,
  };
}

export async function resolveConnection(
  tenantId: string,
  agent: Pick<AgentConfig, "provider" | "model">,
): Promise<Conn> {
  const rows = await getProviderRows(tenantId);
  const exact = rows.find(
    (row) => row.provider === agent.provider && row.enabled && row.apiKey,
  );
  const def = exact ? findProviderDefinition(exact.provider) : undefined;
  if (exact && def) {
    return {
      provider: exact.provider,
      model: agent.model || exact.model || def.defaultModel,
      apiKey: exact.apiKey,
      baseUrl: (exact.baseUrl || def.baseUrl).replace(/\/+$/, ""),
      kind: def.kind,
    };
  }

  for (const row of rows) {
    if (!row.enabled || !row.apiKey) continue;
    const definition = findProviderDefinition(row.provider);
    if (!definition) continue;
    return {
      provider: row.provider,
      model: row.model || definition.defaultModel,
      apiKey: row.apiKey,
      baseUrl: (row.baseUrl || definition.baseUrl).replace(/\/+$/, ""),
      kind: definition.kind,
    };
  }

  const env = fromEnv(agent.provider, agent.model);
  if (env) return env;
  for (const provider of Object.keys(ENV_KEYS)) {
    const conn = fromEnv(provider, "");
    if (conn) return conn;
  }

  throw new Error(
    "هیچ سرویس‌دهنده هوش مصنوعی فعالی با کلید معتبر تنظیم نشده است. ابتدا کلید یک سرویس را در تب «کلیدهای API» ذخیره کنید.",
  );
}

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`${response.status}: ${(await response.text()).slice(0, 220)}`);
  }
  return (await response.json()) as Record<string, unknown>;
}

export async function callAgentModel(
  conn: Conn,
  messages: ChatMessage[],
  options: { temperature?: number; maxTokens?: number } = {},
): Promise<string> {
  const temperature = options.temperature ?? 0.7;
  const maxTokens = options.maxTokens ?? 1600;

  if (conn.kind === "anthropic") {
    const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
    const data = await post(
      `${conn.baseUrl}/messages`,
      { "x-api-key": conn.apiKey, "anthropic-version": "2023-06-01" },
      {
        model: conn.model,
        system: system || undefined,
        messages: messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role, content: m.content })),
        temperature,
        max_tokens: maxTokens,
      },
    );
    const content = data.content as Array<{ text?: string }> | undefined;
    const text = content?.[0]?.text;
    if (!text?.trim()) throw new Error("پاسخ خالی از Anthropic دریافت شد.");
    return text.trim();
  }

  if (conn.kind === "google") {
    const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
    const data = await post(
      `${conn.baseUrl}/models/${encodeURIComponent(conn.model)}:generateContent?key=${encodeURIComponent(conn.apiKey)}`,
      {},
      {
        contents: messages.filter((m) => m.role !== "system").map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        systemInstruction: system ? { parts: [{ text: system }] } : undefined,
        generationConfig: { temperature, maxOutputTokens: maxTokens },
      },
    );
    const candidates = data.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
    const text = candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text?.trim()) throw new Error("پاسخ خالی از Google دریافت شد.");
    return text.trim();
  }

  const data = await post(
    `${conn.baseUrl}/chat/completions`,
    { Authorization: `Bearer ${conn.apiKey}` },
    { model: conn.model, messages, temperature, max_tokens: maxTokens },
  );
  const choices = data.choices as Array<{ message?: { content?: string } }> | undefined;
  const text = choices?.[0]?.message?.content;
  if (!text?.trim()) throw new Error("پاسخ خالی از سرویس‌دهنده دریافت شد.");
  return text.trim();
}

export async function generateSectionContent(input: {
  tenantId: string;
  agent: AgentConfig;
  brief: string;
  context: string;
}): Promise<ContentResult> {
  const conn = await resolveConnection(input.tenantId, input.agent);
  const duties = findSection(input.agent.section)?.duties ?? "";
  const content = await callAgentModel(
    conn,
    [
      {
        role: "system",
        content: [
          input.agent.personaPrompt,
          duties,
          input.agent.duties ? `شرح وظایف:\n${input.agent.duties}` : "",
          "خروجی فارسی و آمادهٔ انتشار بده؛ توضیح اضافه و مقدمه ننویس.",
        ]
          .filter(Boolean)
          .join("\n\n"),
      },
      {
        role: "user",
        content: [
          input.brief ? `درخواست:\n${input.brief}` : "",
          input.context ? `وضعیت فعلی:\n${input.context}` : "",
        ]
          .filter(Boolean)
          .join("\n\n"),
      },
    ],
    { temperature: input.agent.temperature, maxTokens: 1600 },
  );
  return { content, provider: conn.provider, model: conn.model };
}

export async function generateCodePatch(input: {
  tenantId: string;
  agent: AgentConfig;
  brief: string;
}): Promise<string> {
  const conn = await resolveConnection(input.tenantId, input.agent);
  return callAgentModel(
    conn,
    [
      {
        role: "system",
        content: `${input.agent.personaPrompt}\n\n${input.agent.duties}\n\nپچ را با قالب «### فایل: مسیر» و بلوک diff بده. اگر اطلاعات کافی نیست سؤال بپرس و پچ نساز.`,
      },
      { role: "user", content: input.brief },
    ],
    { temperature: Math.min(input.agent.temperature, 0.4), maxTokens: 2200 },
  );
}

export type MediaKind = "logo" | "image" | "gif" | "video";

export type MediaResult = { url: string; storagePath: string; provider: string };

function toBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function upload(scope: string, bytes: Uint8Array) {
  const supabase = await getSupabaseAdminClient();
  const bucket = supabase.storage.from("ai-media");
  const storagePath = `${scope}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.png`;
  const body = new Blob([bytes as unknown as BlobPart], { type: "image/png" });
  let result = await bucket.upload(storagePath, body, { contentType: "image/png", upsert: true });
  if (result.error && /bucket/i.test(result.error.message)) {
    await supabase.storage.createBucket("ai-media", { public: true });
    result = await bucket.upload(storagePath, body, { contentType: "image/png", upsert: true });
  }
  if (result.error) throw new Error(`ذخیرهٔ فایل در Supabase انجام نشد: ${result.error.message}`);
  const { data } = bucket.getPublicUrl(storagePath);
  return { url: data.publicUrl, storagePath };
}

export async function generateMediaAsset(input: {
  tenantId: string;
  scope: string;
  kind: MediaKind;
  prompt: string;
}): Promise<MediaResult> {
  if (input.kind === "gif" || input.kind === "video") {
    throw new Error(
      "تولید مستقیم گیف و ویدئو به سرویس ویدئویی نیاز دارد و فعال نیست. از گزینهٔ «بستهٔ سناریو» استفاده کنید تا پرامپت صحنه‌ها آماده شود.",
    );
  }

  const prompt =
    input.kind === "logo"
      ? `${input.prompt}. لوگوی مینیمال و حرفه‌ای، پس‌زمینهٔ ساده، بدون متن اضافه.`
      : input.prompt;

  const rows = await getProviderRows(input.tenantId);
  const openaiKey =
    rows.find((row) => row.provider === "openai" && row.apiKey)?.apiKey ??
    (process.env.OPENAI_API_KEY ?? "");
  const googleKey =
    rows.find((row) => row.provider === "google" && row.apiKey)?.apiKey ??
    (process.env.GOOGLE_API_KEY ?? process.env.GEMINI_API_KEY ?? "");

  if (openaiKey) {
    const data = await post(
      "https://api.openai.com/v1/images/generations",
      { Authorization: `Bearer ${openaiKey}` },
      { model: "gpt-image-1", prompt, size: "1024x1024", n: 1 },
    );
    const items = data.data as Array<{ b64_json?: string }> | undefined;
    const base64 = items?.[0]?.b64_json;
    if (!base64) throw new Error("سرویس تصویر خروجی برنگرداند.");
    return { ...(await upload(input.scope, toBytes(base64))), provider: "openai" };
  }

  if (googleKey) {
    const data = await post(
      `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${encodeURIComponent(googleKey)}`,
      {},
      { instances: [{ prompt }], parameters: { sampleCount: 1, aspectRatio: "1:1" } },
    );
    const predictions = data.predictions as Array<{ bytesBase64Encoded?: string }> | undefined;
    const base64 = predictions?.[0]?.bytesBase64Encoded;
    if (!base64) throw new Error("Imagen خروجی تصویری برنگرداند.");
    return { ...(await upload(input.scope, toBytes(base64))), provider: "google" };
  }

  throw new Error(
    "برای تولید تصویر و لوگو باید کلید OpenAI یا Google را در تب «کلیدهای API» ذخیره کنید.",
  );
}
