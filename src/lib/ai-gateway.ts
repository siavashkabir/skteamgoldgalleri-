import "server-only";

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { db } from "@/lib/db";
import { APINEX_AUTO_MODEL } from "@/lib/tenant-ai";

export const AI_PROVIDER_IDS = ["groq", "mistral", "openrouter", "custom"] as const;
export type AiProviderId = (typeof AI_PROVIDER_IDS)[number];
export type AiTaskPurpose = "chat" | "media" | "coding";
export type ChatContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };
export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string | ChatContentPart[];
};

export type AiProviderConfig = {
  id: AiProviderId;
  apiKey: string;
  baseUrl: string;
  model: string;
  priority: number;
  enabled: boolean;
  mediaModel?: string;
  codingModel?: string;
  /** کلیدهای جایگزین همان سرویس؛ اگر کلید اصلی از کار افتاد به ترتیب امتحان می‌شوند. */
  backupKeys?: string[];
};

export type PlatformAiProviderSummary = {
  id: AiProviderId;
  label: string;
  baseUrl: string;
  model: string;
  priority: number;
  enabled: boolean;
  hasKey: boolean;
  mediaModel: string;
  codingModel: string;
  backupKeyCount: number;
};

const PLATFORM_AI_SETTINGS_PREFIX = "platform_ai_provider_";

/**
 * فهرست مدل‌های APInex برای هر کلید کش می‌شود تا هر درخواست چت یک رفت‌وبرگشت
 * شبکه‌ای اضافه نداشته باشد؛ این کار زمان پاسخ را محسوس کوتاه می‌کند.
 */
const apinexModelCache = new Map<string, { at: number; models: string[] }>();
const APINEX_MODEL_CACHE_TTL = 5 * 60 * 1000;

function apinexCacheKey(provider: AiProviderConfig) {
  return `${provider.baseUrl.replace(/\/+$/, "")}|${provider.apiKey.slice(-12)}`;
}

async function listApinexModelsCached(provider: AiProviderConfig) {
  const key = apinexCacheKey(provider);
  const cached = apinexModelCache.get(key);
  if (cached && Date.now() - cached.at < APINEX_MODEL_CACHE_TTL) {
    return cached.models;
  }
  const models = await listApinexModels(provider);
  apinexModelCache.set(key, { at: Date.now(), models });
  return models;
}

const APINEX_FALLBACK_MODELS = [
  "free/gpt-6-luna",
  "free/deepseek-v4-flash-0731",
  "free/deepseek-v4.1-flash",
  "free/kimi-k3",
  "free/gemini-4-hydrogen",
  "free/glm-5.3-flash",
] as const;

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
  const [result, platformProviders] = await Promise.all([
    db.execute({
    sql: `SELECT provider, api_key_encrypted, base_url, model, priority
          FROM ai_providers
          WHERE tenant_id = ? AND enabled = 1
            AND api_key_encrypted IS NOT NULL
          ORDER BY priority, provider`,
    args: [tenantId],
    }),
    loadPlatformProviders(),
  ]);
  const tenantProviders = await Promise.all(
    result.rows.map(async (row) => ({
      id: String(row.provider) as AiProviderId,
      apiKey: await decryptSecret(String(row.api_key_encrypted)),
      baseUrl: String(row.base_url),
      model: String(row.model),
      priority: Number(row.priority),
      enabled: true,
    })),
  );
  const resolved = new Map(
    platformProviders.filter((provider) => provider.enabled).map((provider) => [
      provider.id,
      provider,
    ]),
  );
  for (const provider of tenantProviders) {
    resolved.set(provider.id, provider);
  }
  return [...resolved.values()].sort(
    (left, right) =>
      left.priority - right.priority || left.id.localeCompare(right.id),
  );
}

export async function getPlatformAiProvider(
  providerId: AiProviderId,
): Promise<PlatformAiProviderSummary> {
  const provider = await loadPlatformProvider(providerId);
  return {
    id: providerId,
    label: PROVIDER_DEFAULTS[providerId].label,
    baseUrl: provider?.baseUrl ?? PROVIDER_DEFAULTS[providerId].baseUrl,
    model: provider?.model ?? PROVIDER_DEFAULTS[providerId].model,
    priority: provider?.priority ?? AI_PROVIDER_IDS.indexOf(providerId),
    enabled: provider?.enabled ?? false,
    hasKey: Boolean(provider?.apiKey),
    mediaModel: provider?.mediaModel ?? "",
    codingModel: provider?.codingModel ?? "",
    backupKeyCount: provider?.backupKeys?.length ?? 0,
  };
}

export async function listPlatformAiProviders(): Promise<
  PlatformAiProviderSummary[]
> {
  const stored = new Map(
    (await loadPlatformProviders()).map((provider) => [provider.id, provider]),
  );
  return AI_PROVIDER_IDS.map((id) => {
    const provider = stored.get(id);
    return {
      id,
      label: PROVIDER_DEFAULTS[id].label,
      baseUrl: provider?.baseUrl ?? PROVIDER_DEFAULTS[id].baseUrl,
      model: provider?.model ?? PROVIDER_DEFAULTS[id].model,
      priority: provider?.priority ?? AI_PROVIDER_IDS.indexOf(id) + 1,
      enabled: provider?.enabled ?? false,
      hasKey: Boolean(provider?.apiKey),
      mediaModel: provider?.mediaModel ?? "",
      codingModel: provider?.codingModel ?? "",
      backupKeyCount: provider?.backupKeys?.length ?? 0,
    };
  });
}

export async function savePlatformAiProvider(input: {
  provider: AiProviderId;
  apiKey?: string;
  baseUrl: string;
  model: string;
  priority: number;
  enabled: boolean;
  mediaModel?: string;
  codingModel?: string;
  backupKeys?: string[];
}) {
  const existing = await loadPlatformProvider(input.provider);
  const apiKey = input.apiKey?.trim() || existing?.apiKey;
  const backupKeys = input.backupKeys === undefined
    ? existing?.backupKeys ?? []
    : input.backupKeys
        .map((key) => key.trim())
        .filter(Boolean)
        .slice(0, 8);
  if (input.enabled && !apiKey) {
    throw new AiGatewayError(
      "NOT_CONFIGURED",
      "برای فعال‌سازی APInex ابتدا کلید API را وارد کنید.",
    );
  }
  const provider = {
    id: input.provider,
    apiKey: apiKey ?? "",
    baseUrl: input.baseUrl,
    model: input.model,
    priority: input.priority,
    enabled: input.enabled,
    mediaModel: input.mediaModel?.trim() || undefined,
    codingModel: input.codingModel?.trim() || undefined,
    backupKeys,
  } satisfies AiProviderConfig;
  await db.execute({
    sql: `INSERT INTO platform_settings (key, value) VALUES (?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    args: [
      `${PLATFORM_AI_SETTINGS_PREFIX}${input.provider}`,
      await encryptSecret(JSON.stringify(provider)),
    ],
  });
}

export async function getPlatformProviderForPing(
  providerId: AiProviderId,
  candidate: {
    apiKey?: string;
    baseUrl?: string;
    model?: string;
  } = {},
) {
  const stored = await loadPlatformProvider(providerId);
  const apiKey = candidate.apiKey?.trim() || stored?.apiKey;
  if (!apiKey) {
    throw new AiGatewayError("NOT_CONFIGURED", "ابتدا کلید API را تنظیم کنید.");
  }
  return {
    id: providerId,
    apiKey,
    baseUrl:
      candidate.baseUrl?.trim() ||
      stored?.baseUrl ||
      PROVIDER_DEFAULTS[providerId].baseUrl,
    model:
      candidate.model?.trim() ||
      stored?.model ||
      PROVIDER_DEFAULTS[providerId].model,
    priority: stored?.priority ?? AI_PROVIDER_IDS.indexOf(providerId),
    enabled: stored?.enabled ?? true,
  } satisfies AiProviderConfig;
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
      const result = await callProviderWithModelFallback(
        provider,
        messages,
        options,
      );
      return { content: result.content, provider: provider.id, model: result.model };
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

export async function saveEncryptedPlatformValue(
  settingKey: string,
  value: string,
): Promise<void> {
  await db.execute({
    sql: `INSERT INTO platform_settings (key, value) VALUES (?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    args: [settingKey, await encryptSecret(value)],
  });
}

export async function readEncryptedPlatformValue(
  settingKey: string,
): Promise<string | null> {
  const result = await db.execute({
    sql: "SELECT value FROM platform_settings WHERE key = ? LIMIT 1",
    args: [settingKey],
  });
  const value = result.rows[0]?.value;
  if (typeof value !== "string" || !value) return null;
  try {
    return await decryptSecret(value);
  } catch {
    return null;
  }
}

export type PlatformModelCatalog = {
  groups: Array<{ label: string; models: string[] }>;
  sources: Array<{
    provider: AiProviderId;
    label: string;
    ok: boolean;
    count: number;
    error?: string;
  }>;
};

/**
 * مدل‌های همهٔ کلیدها (اصلی و پشتیبان) را با هم می‌خواند. هر کلید جدا و با
 * مهلت کوتاه آزموده می‌شود تا یک کلید خراب، فهرست مدل‌ها را خالی یا صفحه را
 * بی‌پاسخ نکند.
 */
export async function listPlatformModelCatalog(): Promise<PlatformModelCatalog> {
  const providers = (await loadPlatformProviders())
    .filter((provider) => provider.enabled && provider.apiKey)
    .sort((left, right) => left.priority - right.priority);
  const targets = providers.flatMap((provider) =>
    [provider.apiKey, ...(provider.backupKeys ?? [])].map((apiKey, index) => ({
      provider,
      apiKey,
      keyLabel: index === 0 ? "کلید اصلی" : `کلید ${index + 1}`,
    })),
  );
  const settled = await Promise.all(
    targets.map(async (target) => {
      try {
        const response = await fetch(
          `${target.provider.baseUrl.replace(/\/+$/, "")}/models`,
          {
            headers: { Authorization: `Bearer ${target.apiKey}` },
            cache: "no-store",
            signal: AbortSignal.timeout(8_000),
          },
        );
        if (!response.ok) {
          return {
            target,
            ok: false,
            models: [] as string[],
            error:
              response.status === 401 || response.status === 403
                ? "این کلید دسترسی ندارد."
                : `پاسخ ${response.status}`,
          };
        }
        const payload = (await response.json()) as {
          data?: Array<{ id?: unknown }>;
        };
        const models = (payload.data ?? [])
          .map((model) => model.id)
          .filter(
            (id): id is string => typeof id === "string" && id.length > 0,
          );
        return { target, ok: true, models, error: undefined };
      } catch {
        return {
          target,
          ok: false,
          models: [] as string[],
          error: "پاسخ نداد یا زمان تمام شد.",
        };
      }
    }),
  );
  const groups: PlatformModelCatalog["groups"] = [];
  const sources: PlatformModelCatalog["sources"] = [];
  const seen = new Set<string>();
  for (const item of settled) {
    const label = `${PROVIDER_DEFAULTS[item.target.provider.id].label} · ${item.target.keyLabel}`;
    sources.push({
      provider: item.target.provider.id,
      label,
      ok: item.ok,
      count: item.models.length,
      error: item.error,
    });
    if (!item.ok) continue;
    const fresh = item.models.filter((model) => !seen.has(model));
    if (!fresh.length) continue;
    fresh.forEach((model) => seen.add(model));
    groups.push({ label, models: fresh });
  }
  return { groups, sources };
}

export async function generateWithPlatformFallback(
  messages: ChatMessage[],
  options: {
    temperature?: number;
    maxTokens?: number;
    purpose?: AiTaskPurpose;
    /** مدل ثابت و اختصاصی؛ وقتی مقدار داشته باشد چرخش خودکار مدل‌ها انجام نمی‌شود. */
    model?: string;
    timeoutMs?: number;
  } = {},
) {
  const providers = (await loadPlatformProviders())
    .filter((provider) => provider.enabled && provider.apiKey)
    .sort((left, right) => left.priority - right.priority);
  if (!providers.length) {
    throw new AiGatewayError(
      "NO_PLATFORM_PROVIDERS",
      "ارائه‌دهنده هوش مصنوعی سراسری برای دستیار مستر ادمین فعال نیست.",
    );
  }

  // هر کلید جدا امتحان می‌شود؛ یک کلید سوخته نباید دستیار را از کار بیندازد.
  const candidates = providers.flatMap((provider) =>
    [provider.apiKey, ...(provider.backupKeys ?? [])].map((apiKey, index) => ({
      provider,
      apiKey,
      label: index === 0 ? provider.id : `${provider.id} (کلید ${index + 1})`,
    })),
  );
  const errors: string[] = [];
  const pinnedModel = options.model?.trim();
  if (pinnedModel) {
    for (const candidate of candidates) {
      try {
        const content = await callProvider(
          { ...candidate.provider, apiKey: candidate.apiKey, model: pinnedModel },
          messages,
          {
            temperature: options.temperature,
            maxTokens: options.maxTokens,
            timeoutMs: options.timeoutMs ?? 45000,
          },
        );
        return {
          content,
          provider: candidate.provider.id,
          model: pinnedModel,
        };
      } catch (error) {
        // مدل ثابت پاسخ نداد یا کلید دسترسی نداشت؛ کلید بعدی امتحان می‌شود.
        errors.push(
          `${candidate.label}: ${error instanceof Error ? error.message : "خطای نامشخص"}`,
        );
      }
    }
  }

  for (const candidate of candidates) {
    const provider = candidate.provider;
    try {
      const selectedModel = options.purpose === "media"
        ? provider.mediaModel
        : options.purpose === "coding"
          ? provider.codingModel
          : undefined;
      const result = await callProviderWithModelFallback(
        {
          ...provider,
          apiKey: candidate.apiKey,
          model: selectedModel || provider.model,
        },
        messages,
        options,
      );
      return { content: result.content, provider: provider.id, model: result.model };
    } catch (error) {
      errors.push(
        `${candidate.label}: ${error instanceof Error ? error.message : "خطای نامشخص"}`,
      );
    }
  }
  throw new AiGatewayError(
    "ALL_PLATFORM_PROVIDERS_FAILED",
    "هیچ ارائه‌دهنده سراسری برای دستیار مستر ادمین پاسخ نداد.",
    errors,
  );
}

export async function pingProvider(config: AiProviderConfig) {
  if (isApinexProvider(config)) {
    await validateApinexAccess(config);
  }
  const startedAt = Date.now();
  const result = await callProviderWithModelFallback(
    config,
    [{ role: "user", content: "Reply only with OK." }],
    { maxTokens: 8, timeoutMs: 12000 },
  );
  return {
    ok: Boolean(result.content),
    latencyMs: Date.now() - startedAt,
    model: result.model,
  };
}

export async function listProviderModels(config: AiProviderConfig) {
  if (!isApinexProvider(config)) return [];
  return listApinexModels(config);
}

export async function listProviderModelCatalog(config: AiProviderConfig): Promise<{
  models: string[];
  freeModels: string[];
  mediaModels: string[];
  codingModels: string[];
  recommendedMediaModel?: string;
  recommendedCodingModel?: string;
  recommendedFreeMediaModel?: string;
  recommendedFreeCodingModel?: string;
}> {
  if (!isApinexProvider(config)) return { models: [], freeModels: [], mediaModels: [], codingModels: [] };
  let tokenModels: string[] = [];
  let tokenModelError = "";
  try {
    const response = await fetch(`${config.baseUrl.replace(/\/+$/, "")}/models`, {
      headers: { Authorization: `Bearer ${config.apiKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
    if (response.ok) {
      const payload = (await response.json()) as { data?: Array<{ id?: unknown }> };
      tokenModels = (payload.data ?? [])
        .map((model) => model.id)
        .filter((id): id is string => typeof id === "string" && id.length > 0);
    } else {
      tokenModelError = `فهرست مدل‌های قابل‌دسترسی با این کلید دریافت نشد (${response.status}).`;
    }
  } catch {
    tokenModelError = "دسترسی به فهرست مدل‌های کلید API برقرار نشد.";
  }

  let response: Response | null = null;
  try {
    response = await fetch("https://apinex.bond/api/public/models", {
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    response = null;
  }
  if (response?.ok) {
    const payload = (await response.json()) as {
      models?: Array<{
        id?: unknown;
        health?: unknown;
        supportsVision?: unknown;
        supportsTools?: unknown;
        contextWindow?: unknown;
        allowFree?: unknown;
        dollarsPer1M?: unknown;
      }>;
    };
    const available = (payload.models ?? [])
      .filter((model) => typeof model.id === "string" && model.health !== "down")
      .filter((model) => !tokenModels.length || tokenModels.includes(model.id as string))
      .sort((left, right) =>
        Number(Boolean(right.supportsTools)) - Number(Boolean(left.supportsTools)) ||
        Number(Boolean(right.supportsVision)) - Number(Boolean(left.supportsVision)) ||
        modelContextSize(right.contextWindow) - modelContextSize(left.contextWindow),
      );
    const knownIds = new Set(available.map((model) => model.id as string));
    const models = [
      ...available.map((model) => model.id as string),
      ...tokenModels.filter((id) => !knownIds.has(id)),
    ];
    if (models.length) {
      return {
        models,
        mediaModels: available.filter((model) => model.supportsVision === true).map((model) => model.id as string),
        codingModels: available.filter((model) => model.supportsTools === true).map((model) => model.id as string),
        freeModels: [
          ...available
            .filter((model) => model.allowFree === true && model.dollarsPer1M === 0)
            .map((model) => model.id as string),
          ...tokenModels.filter((id) => id.startsWith("free/") && !available.some((model) => model.id === id)),
        ],
        recommendedMediaModel: available.find((model) => model.supportsVision === true)?.id as string | undefined,
        recommendedCodingModel: available.find((model) => model.supportsTools === true)?.id as string | undefined,
        recommendedFreeMediaModel: available.find((model) => model.supportsVision === true && model.allowFree === true && model.dollarsPer1M === 0)?.id as string | undefined,
        recommendedFreeCodingModel: available.find((model) => model.supportsTools === true && model.allowFree === true && model.dollarsPer1M === 0)?.id as string | undefined,
      };
    }
  }
  if (tokenModels.length) {
    const freeModels = tokenModels.filter((id) => id.startsWith("free/"));
    return { models: tokenModels, freeModels, mediaModels: tokenModels, codingModels: tokenModels };
  }
  if (tokenModelError) throw new Error(tokenModelError);
  return { models: [], freeModels: [], mediaModels: [], codingModels: [] };
}

export async function detectProviderTemperatureLimit(provider: AiProviderConfig) {
  let model = provider.model;
  if (model === APINEX_AUTO_MODEL) {
    const catalog = await listProviderModelCatalog(provider);
    model = catalog.models.find((id) => id.startsWith("free/")) ?? catalog.models[0] ?? "";
  }
  if (!model) {
    throw new Error("مدل واقعی برای آزمون پیدا نشد؛ ابتدا کلید و فهرست مدل‌ها را تنظیم کنید.");
  }

  async function acceptsTemperature(value: number) {
    const response = await fetch(`${provider.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${provider.apiKey}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: "Reply with one character only." }],
        temperature: value,
        max_tokens: 1,
      }),
    });
    if (response.ok) return true;
    const payload = await response.json().catch(() => null) as { error?: { message?: string } | string; message?: string } | null;
    const detail = typeof payload?.error === "string"
      ? payload.error
      : payload?.error?.message ?? payload?.message ?? "خطای نامشخص ارائه‌دهنده";
    if ((response.status === 400 || response.status === 422) && /temperature/i.test(detail)) {
      return false;
    }
    throw new Error(`تشخیص سقف با مدل ${model} انجام نشد (${response.status}): ${detail}`);
  }

  if (!(await acceptsTemperature(0))) {
    throw new Error("مدل یا ارائه‌دهنده حتی دمای ۰ را هم نپذیرفت؛ سقف قابل تشخیص نیست.");
  }
  if (await acceptsTemperature(2)) return { limit: 2, model };

  let accepted = 0;
  let rejected = 20;
  while (rejected - accepted > 1) {
    const midpoint = Math.floor((accepted + rejected) / 2);
    if (await acceptsTemperature(midpoint / 10)) accepted = midpoint;
    else rejected = midpoint;
  }
  return { limit: accepted / 10, model };
}

function modelContextSize(value: unknown) {
  const text = typeof value === "string" ? value.toUpperCase() : "";
  const number = Number.parseFloat(text);
  if (!Number.isFinite(number)) return 0;
  return text.endsWith("M") ? number * 1_000_000 : text.endsWith("K") ? number * 1_000 : number;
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

/**
 * خطاهای موقت ارائه‌دهنده (محدودیت نرخ یا خطای سمت سرور) نباید بلافاصله
 * کاربر را با پیام «هیچ ارائه‌دهنده‌ای پاسخ نداد» روبه‌رو کنند؛ وقتی دو پنل
 * هم‌زمان درخواست می‌فرستند معمولاً همین حالت رخ می‌دهد.
 */
const RETRYABLE_PROVIDER_STATUSES = new Set([429, 500, 502, 503, 504]);
const PROVIDER_RETRY_DELAYS_MS = [700, 1800];

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
  const headers: Record<string, string> = {
    Authorization: `Bearer ${provider.apiKey}`,
    "Content-Type": "application/json",
  };
  if (provider.id === "openrouter") {
    headers["HTTP-Referer"] =
      process.env.NEXT_PUBLIC_APP_URL ?? "https://skteam.ir";
    headers["X-Title"] = "SK Team Storefront";
  }
  const endpoint = `${provider.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const payloadBody = JSON.stringify({
    model: provider.model,
    messages,
    temperature: options.temperature ?? 0.3,
    max_tokens: options.maxTokens ?? 700,
  });
  const maxAttempts = PROVIDER_RETRY_DELAYS_MS.length + 1;
  let lastError: Error = new Error("خطای نامشخص ارائه‌دهنده");

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      options.timeoutMs ?? 30000,
    );
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers,
        body: payloadBody,
      });
      const payload = (await response.json().catch(() => null)) as {
        choices?: Array<{ message?: { content?: unknown } }>;
        error?: { message?: string } | string;
      } | null;
      if (!response.ok) {
        const detail =
          typeof payload?.error === "string"
            ? payload.error
            : payload?.error?.message;
        const statusError = new Error(
          `درخواست ناموفق بود (${response.status})${detail ? `: ${detail}` : ""}`,
        );
        if (
          RETRYABLE_PROVIDER_STATUSES.has(response.status) &&
          attempt + 1 < maxAttempts
        ) {
          lastError = statusError;
          console.warn(
            `AI provider ${provider.id} returned ${response.status}; retrying in ${PROVIDER_RETRY_DELAYS_MS[attempt]}ms`,
          );
          await wait(PROVIDER_RETRY_DELAYS_MS[attempt]);
          continue;
        }
        throw statusError;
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
      if (error instanceof TypeError && attempt + 1 < maxAttempts) {
        lastError = error;
        await wait(PROVIDER_RETRY_DELAYS_MS[attempt]);
        continue;
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError;
}

async function callProviderWithModelFallback(
  provider: AiProviderConfig,
  messages: ChatMessage[],
  options: {
    temperature?: number;
    maxTokens?: number;
    timeoutMs?: number;
  },
) {
  if (!isApinexProvider(provider)) {
    return {
      content: await callProvider(provider, messages, options),
      model: provider.model,
    };
  }

  const configuredModels =
    provider.model === APINEX_AUTO_MODEL ? [] : [provider.model];
  if (configuredModels.length) {
    try {
      return {
        content: await callProvider(provider, messages, options),
        model: provider.model,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "خطای نامشخص";
      if (message.includes("(401)")) throw error;
      // مدل انتخابی پاسخ نداد؛ با مدل‌های رایگان جایگزین ادامه می‌دهیم تا
      // کاربر پیام خطای فوری نگیرد.
      console.warn("Configured AI model failed; retrying with fallback models", message);
    }
  }
  let availableModels: string[] = [];
  try {
    availableModels = await listApinexModelsCached(provider);
  } catch {
    availableModels = [...APINEX_FALLBACK_MODELS];
  }
  const models = [
    ...configuredModels,
    ...(provider.model === APINEX_AUTO_MODEL
      ? availableModels.filter(
          (model) => !configuredModels.includes(model),
        )
      : []),
    ...APINEX_FALLBACK_MODELS.filter(
      (model) =>
        !configuredModels.includes(model) && !availableModels.includes(model),
    ),
    ...(provider.model === APINEX_AUTO_MODEL
      ? []
      : availableModels.filter(
          (model) =>
            !configuredModels.includes(model) &&
            !(APINEX_FALLBACK_MODELS as readonly string[]).includes(model),
        )),
  ];
  const errors: string[] = [];
  for (const model of models.slice(0, 6)) {
    try {
      return {
        content: await callProvider({ ...provider, model }, messages, options),
        model,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "خطای نامشخص";
      errors.push(`${model}: ${message}`);
      if (message.includes("(401)")) break;
    }
  }
  if (errors.every((error) => error.includes("(403)"))) {
    try {
      await validateApinexAccess(provider);
      throw new Error(
        "کلید APInex معتبر است، اما این حساب برای فراخوانی مدل‌ها مجوز ندارد. کلید را در apinex.bond/keys دوباره بسازید و دسترسی Chat Completions حساب را بررسی کنید.",
      );
    } catch (error) {
      throw error;
    }
  }
  throw new Error(errors.join("\n"));
}

function isApinexProvider(provider: AiProviderConfig) {
  try {
    return new URL(provider.baseUrl).hostname === "api.apinex.bond";
  } catch {
    return false;
  }
}

async function listApinexModels(provider: AiProviderConfig) {
  const publicUrl = `https://apinex.bond/api/public/models`;
  const publicResponse = await fetch(publicUrl, {
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (publicResponse.ok) {
    const payload = (await publicResponse.json()) as {
      models?: Array<{
        id?: unknown;
        health?: unknown;
        allowFree?: unknown;
        dollarsPer1M?: unknown;
        supportsTools?: unknown;
        supportsVision?: unknown;
        contextWindow?: unknown;
      }>;
    };
    const models = (payload.models ?? [])
      .filter(
        (model) =>
          model.allowFree === true &&
          model.health !== "down" &&
          model.dollarsPer1M === 0,
      )
      .sort(
        (left, right) =>
          Number(Boolean(right.supportsTools)) -
            Number(Boolean(left.supportsTools)) ||
          Number(Boolean(right.supportsVision)) -
            Number(Boolean(left.supportsVision)) ||
          contextSize(right.contextWindow) - contextSize(left.contextWindow),
      )
      .map((model) => model.id)
      .filter((model): model is string => typeof model === "string");
    if (models.length) return models;
  }

  function contextSize(value: unknown) {
    const text = typeof value === "string" ? value.toUpperCase() : "";
    const number = Number.parseFloat(text);
    if (!Number.isFinite(number)) return 0;
    return text.endsWith("M") ? number * 1_000_000 : number * 1_000;
  }

  const response = await fetch(
    `${provider.baseUrl.replace(/\/+$/, "")}/models`,
    {
      headers: { Authorization: `Bearer ${provider.apiKey}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    },
  );
  if (!response.ok) {
    throw new Error(`دریافت مدل‌های APInex ناموفق بود (${response.status})`);
  }
  const payload = (await response.json()) as {
    data?: Array<{ id?: unknown }>;
  };
  return (payload.data ?? [])
    .map((model) => model.id)
    .filter(
      (model): model is string =>
        typeof model === "string" && model.startsWith("free/"),
    );
}

async function validateApinexAccess(provider: AiProviderConfig) {
  if (!provider.apiKey.startsWith("sk-apx")) {
    throw new Error(
      "کلید واردشده معتبر نیست. در apinex.bond/keys یک API key جدید با پیشوند sk-apx بسازید؛ ورود CLI یا کد دستگاه جایگزین API key نیست.",
    );
  }
  const headers = { Authorization: `Bearer ${provider.apiKey}` };
  const [subscriptionResponse, balanceResponse] = await Promise.all([
    fetch(`${provider.baseUrl.replace(/\/+$/, "")}/subscription`, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    }),
    fetch(`${provider.baseUrl.replace(/\/+$/, "")}/balance`, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    }),
  ]);
  if (!balanceResponse.ok) {
    throw new Error(
      balanceResponse.status === 401 || balanceResponse.status === 403
        ? "این API key توسط APInex پذیرفته نشد. یک کلید فعال و جدید از apinex.bond/keys بسازید."
        : `اعتبارسنجی کلید APInex ناموفق بود (${balanceResponse.status}).`,
    );
  }
  if (subscriptionResponse.ok) {
    const subscription = (await subscriptionResponse.json()) as {
      allowed?: unknown;
      tokens_remaining?: unknown;
      resets_at_utc?: unknown;
    };
    if (subscription.allowed === false) {
      const reset = subscription.resets_at_utc
        ? new Date(String(subscription.resets_at_utc)).toLocaleString("fa-IR")
        : "پس از تمدید سهمیه";
      throw new Error(
        `سهمیه رایگان APInex این حساب تمام شده است؛ مدل خودکار بعد از بازنشانی (${reset}) فعال می‌شود.`,
      );
    }
  }
}

async function loadPlatformProvider(
  providerId: AiProviderId,
): Promise<AiProviderConfig | null> {
  const result = await db.execute({
    sql: "SELECT value FROM platform_settings WHERE key = ? LIMIT 1",
    args: [`${PLATFORM_AI_SETTINGS_PREFIX}${providerId}`],
  });
  const encrypted = result.rows[0]?.value;
  if (typeof encrypted !== "string") return null;
  const data = JSON.parse(await decryptSecret(encrypted)) as Record<
    string,
    unknown
  >;
  if (
    data.id !== providerId ||
    typeof data.apiKey !== "string" ||
    typeof data.baseUrl !== "string" ||
    typeof data.model !== "string" ||
    typeof data.priority !== "number" ||
    typeof data.enabled !== "boolean"
  ) {
    throw new AiGatewayError(
      "INVALID_PLATFORM_PROVIDER",
      "تنظیمات سراسری APInex معتبر نیست؛ لطفاً آن را دوباره ذخیره کنید.",
    );
  }
  const backupKeys = Array.isArray(data.backupKeys)
    ? data.backupKeys
        .filter((key): key is string => typeof key === "string" && key.trim().length > 0)
        .slice(0, 8)
    : [];
  return { ...data, backupKeys } as AiProviderConfig;
}

async function loadPlatformProviders(): Promise<AiProviderConfig[]> {
  const providers = await Promise.all(
    AI_PROVIDER_IDS.map((provider) => loadPlatformProvider(provider)),
  );
  return providers.filter(
    (provider): provider is AiProviderConfig => provider !== null,
  );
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
