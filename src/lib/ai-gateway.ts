import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { db } from "@/lib/db";

export const AI_PROVIDER_IDS = ["groq", "mistral", "openrouter", "custom"] as const;
export type AiProviderId = (typeof AI_PROVIDER_IDS)[number];
export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type AiProviderConfig = {
  id: AiProviderId;
  apiKey: string;
  baseUrl: string;
  model: string;
  priority: number;
  enabled: boolean;
};

export const PROVIDER_DEFAULTS: Record<
  AiProviderId,
  { label: string; baseUrl: string; model: string }
> = {
  groq: {
    label: "Groq",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "llama-3.3-70b-versatile",
  },
  mistral: {
    label: "Mistral",
    baseUrl: "https://api.mistral.ai/v1",
    model: "mistral-small-latest",
  },
  openrouter: {
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    model: "openai/gpt-4o-mini",
  },
  custom: {
    label: "API سازگار با OpenAI",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
};

export function isAiProviderId(value: unknown): value is AiProviderId {
  return AI_PROVIDER_IDS.includes(value as AiProviderId);
}

export async function listTenantProviders(tenantId: string) {
  const result = await db.execute({
    sql: `SELECT provider, base_url, model, priority, enabled,
                 api_key_encrypted IS NOT NULL AS has_key,
                 last_ping_at, last_ping_ok, last_ping_error
          FROM ai_providers WHERE tenant_id = ? ORDER BY priority, provider`,
    args: [tenantId],
  });
  const stored = new Map(result.rows.map((row) => [String(row.provider), row]));
  return AI_PROVIDER_IDS.map((id) => {
    const row = stored.get(id);
    return {
      id,
      label: PROVIDER_DEFAULTS[id].label,
      baseUrl: row ? String(row.base_url) : PROVIDER_DEFAULTS[id].baseUrl,
      model: row ? String(row.model) : PROVIDER_DEFAULTS[id].model,
      priority: row ? Number(row.priority) : AI_PROVIDER_IDS.indexOf(id),
      enabled: row ? Number(row.enabled) === 1 : false,
      hasKey: row ? Number(row.has_key) === 1 : false,
      lastPingAt: row?.last_ping_at == null ? null : String(row.last_ping_at),
      lastPingOk:
        row?.last_ping_ok == null ? null : Number(row.last_ping_ok) === 1,
      lastPingError:
        row?.last_ping_error == null ? null : String(row.last_ping_error),
    };
  });
}

export async function saveTenantProvider(
  tenantId: string,
  input: {
    provider: AiProviderId;
    apiKey?: string;
    baseUrl: string;
    model: string;
    priority: number;
    enabled: boolean;
  },
) {
  const encryptedKey = input.apiKey ? await encryptSecret(input.apiKey) : null;
  await db.execute({
    sql: `INSERT INTO ai_providers
            (tenant_id, provider, api_key_encrypted, base_url, model, priority, enabled)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(tenant_id, provider) DO UPDATE SET
            api_key_encrypted = COALESCE(excluded.api_key_encrypted, ai_providers.api_key_encrypted),
            base_url = excluded.base_url,
            model = excluded.model,
            priority = excluded.priority,
            enabled = excluded.enabled,
            updated_at = datetime('now')`,
    args: [
      tenantId,
      input.provider,
      encryptedKey,
      input.baseUrl,
      input.model,
      input.priority,
      input.enabled ? 1 : 0,
    ],
  });
}

export async function resolveTenantProviders(
  tenantId: string,
): Promise<AiProviderConfig[]> {
  const result = await db.execute({
    sql: `SELECT provider, api_key_encrypted, base_url, model, priority
          FROM ai_providers
          WHERE tenant_id = ? AND enabled = 1
            AND api_key_encrypted IS NOT NULL
          ORDER BY priority, provider`,
    args: [tenantId],
  });
  return Promise.all(
    result.rows.map(async (row) => ({
      id: String(row.provider) as AiProviderId,
      apiKey: await decryptSecret(String(row.api_key_encrypted)),
      baseUrl: String(row.base_url),
      model: String(row.model),
      priority: Number(row.priority),
      enabled: true,
    })),
  );
}

export async function generateWithFallback(
  tenantId: string,
  messages: ChatMessage[],
  options: { temperature?: number; maxTokens?: number } = {},
) {
  const providers = await resolveTenantProviders(tenantId);
  if (!providers.length) {
    throw new AiGatewayError(
      "NO_PROVIDERS",
      "هیچ ارائه‌دهنده هوش مصنوعی فعالی تنظیم نشده است.",
    );
  }

  const errors: string[] = [];
  for (const provider of providers) {
    try {
      const content = await callProvider(provider, messages, options);
      return { content, provider: provider.id, model: provider.model };
    } catch (error) {
      errors.push(
        `${provider.id}: ${error instanceof Error ? error.message : "خطای نامشخص"}`,
      );
    }
  }
  throw new AiGatewayError(
    "ALL_PROVIDERS_FAILED",
    "هیچ ارائه‌دهنده‌ای پاسخ نداد.",
    errors,
  );
}

export async function pingProvider(config: AiProviderConfig) {
  const startedAt = Date.now();
  const content = await callProvider(
    config,
    [{ role: "user", content: "Reply only with OK." }],
    { maxTokens: 8, timeoutMs: 12000 },
  );
  return { ok: Boolean(content), latencyMs: Date.now() - startedAt };
}

export async function getProviderForPing(
  tenantId: string,
  providerId: AiProviderId,
  candidateApiKey?: string,
  candidateBaseUrl?: string,
  candidateModel?: string,
) {
  const result = await db.execute({
    sql: `SELECT api_key_encrypted, base_url, model, priority, enabled
          FROM ai_providers WHERE tenant_id = ? AND provider = ?`,
    args: [tenantId, providerId],
  });
  const row = result.rows[0];
  if ((!row || row.api_key_encrypted == null) && !candidateApiKey) {
    throw new AiGatewayError("NOT_CONFIGURED", "ابتدا کلید API را تنظیم کنید.");
  }
  return {
    id: providerId,
    apiKey: candidateApiKey
      ? candidateApiKey
      : await decryptSecret(String(row?.api_key_encrypted)),
    baseUrl:
      candidateBaseUrl ||
      String(row?.base_url ?? PROVIDER_DEFAULTS[providerId].baseUrl),
    model:
      candidateModel ||
      String(row?.model ?? PROVIDER_DEFAULTS[providerId].model),
    priority: Number(row?.priority ?? 0),
    enabled: Number(row?.enabled ?? 1) === 1,
  } satisfies AiProviderConfig;
}

export async function recordProviderPing(
  tenantId: string,
  provider: AiProviderId,
  ok: boolean,
  error: string | null,
) {
  await db.execute({
    sql: `UPDATE ai_providers
          SET last_ping_at = datetime('now'), last_ping_ok = ?,
              last_ping_error = ?, updated_at = datetime('now')
          WHERE tenant_id = ? AND provider = ?`,
    args: [ok ? 1 : 0, error, tenantId, provider],
  });
}

async function callProvider(
  provider: AiProviderConfig,
  messages: ChatMessage[],
  options: {
    temperature?: number;
    maxTokens?: number;
    timeoutMs?: number;
  },
) {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.timeoutMs ?? 30000,
  );
  const headers: Record<string, string> = {
    Authorization: `Bearer ${provider.apiKey}`,
    "Content-Type": "application/json",
  };
  if (provider.id === "openrouter") {
    headers["HTTP-Referer"] =
      process.env.NEXT_PUBLIC_APP_URL ?? "https://skteam.ir";
    headers["X-Title"] = "SK Team Storefront";
  }
  try {
    const response = await fetch(
      `${provider.baseUrl.replace(/\/+$/, "")}/chat/completions`,
      {
        method: "POST",
        signal: controller.signal,
        headers,
        body: JSON.stringify({
          model: provider.model,
          messages,
          temperature: options.temperature ?? 0.3,
          max_tokens: options.maxTokens ?? 700,
        }),
      },
    );
    const payload = (await response.json().catch(() => null)) as {
      choices?: Array<{ message?: { content?: unknown } }>;
      error?: { message?: string } | string;
    } | null;
    if (!response.ok) {
      const detail =
        typeof payload?.error === "string"
          ? payload.error
          : payload?.error?.message;
      throw new Error(
        `درخواست ناموفق بود (${response.status})${detail ? `: ${detail}` : ""}`,
      );
    }
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      throw new Error("پاسخ معتبر از ارائه‌دهنده دریافت نشد.");
    }
    return content.trim();
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("زمان پاسخ‌دهی ارائه‌دهنده به پایان رسید.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

async function encryptionSecret() {
  let secret: unknown = process.env.AI_SECRET_ENCRYPTION_KEY;
  if (!secret) {
    const { env } = await getCloudflareContext({ async: true });
    secret = (env as Record<string, unknown>).AI_SECRET_ENCRYPTION_KEY;
  }
  if (typeof secret !== "string" || secret.length < 32) {
    throw new AiGatewayError(
      "ENCRYPTION_KEY_MISSING",
      "متغیر AI_SECRET_ENCRYPTION_KEY روی سرور تنظیم نشده است.",
    );
  }
  return createHash("sha256").update(secret).digest();
}

async function encryptSecret(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", await encryptionSecret(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [
    "v1",
    iv.toString("base64"),
    cipher.getAuthTag().toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

async function decryptSecret(value: string) {
  const [version, iv, tag, encrypted] = value.split(":");
  if (version !== "v1" || !iv || !tag || !encrypted) {
    throw new AiGatewayError(
      "INVALID_ENCRYPTED_KEY",
      "کلید ذخیره‌شده قابل خواندن نیست؛ آن را دوباره تنظیم کنید.",
    );
  }
  const decipher = createDecipheriv(
    "aes-256-gcm",
    await encryptionSecret(),
    Buffer.from(iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(encrypted, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

export class AiGatewayError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly attempts: string[] = [],
  ) {
    super(message);
    this.name = "AiGatewayError";
  }
}
