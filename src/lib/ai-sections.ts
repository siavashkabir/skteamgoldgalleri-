import { db } from "@/lib/db";
import {
  getProviderForPing,
  generateWithFallback,
  isAiProviderId,
  PROVIDER_DEFAULTS,
  type AiProviderId,
  type ChatMessage,
} from "@/lib/ai-gateway";

/**
 * مدل ارشد هر بخش.
 * تنظیمات این بخش فقط از پنل مرکزی (مستر ادمین) نوشته می‌شود؛
 * پنل فروشگاه فقط همین تنظیمات را استفاده می‌کند.
 */
export const AI_SECTION_IDS = [
  "article",
  "reel",
  "product",
  "theme",
  "chat",
  "seo",
] as const;

export type AiSectionId = (typeof AI_SECTION_IDS)[number];

export const AI_SECTION_LABELS: Record<AiSectionId, string> = {
  article: "مقاله",
  reel: "ریلز",
  product: "محصول",
  theme: "پوسته",
  chat: "گفت‌وگو با مشتری",
  seo: "سئو",
};

export const AI_SECTION_HINTS: Record<AiSectionId, string> = {
  article: "تیتر، خلاصه و متن کامل مقاله",
  reel: "تیتر، توضیح و هشتگ‌های ریلز",
  product: "نام و توضیح محصول",
  theme: "دستیار تغییر ظاهر فروشگاه",
  chat: "پاسخ دستیار فروشگاه به مشتری",
  seo: "عنوان و توضیح متای صفحه",
};

export function isAiSectionId(value: unknown): value is AiSectionId {
  return AI_SECTION_IDS.includes(value as AiSectionId);
}

export type SectionModelSetting = {
  section: AiSectionId;
  provider: AiProviderId;
  model: string;
  updatedAt: string | null;
};

let tableReady = false;

/**
 * جدول تنظیمات بخش‌ها را در اولین استفاده می‌سازد تا استقرار بدون
 * اجرای دستی مایگریشن هم کار کند (اسکریپت مایگریشن هم موجود است).
 */
async function ensureSectionTable() {
  if (tableReady) return;
  await db.execute({
    sql: `CREATE TABLE IF NOT EXISTS ai_section_models (
            tenant_id TEXT NOT NULL,
            section TEXT NOT NULL,
            provider TEXT NOT NULL,
            model TEXT NOT NULL,
            updated_at TEXT NOT NULL DEFAULT (datetime('now')),
            PRIMARY KEY (tenant_id, section)
          )`,
    args: [],
  });
  tableReady = true;
}

export async function listSectionModels(tenantId: string): Promise<SectionModelSetting[]> {
  await ensureSectionTable();
  const result = await db.execute({
    sql: `SELECT section, provider, model, updated_at
          FROM ai_section_models WHERE tenant_id = ?`,
    args: [tenantId],
  });
  const bySection = new Map<string, SectionModelSetting>();
  for (const row of result.rows) {
    if (!isAiSectionId(row.section) || !isAiProviderId(row.provider)) continue;
    bySection.set(String(row.section), {
      section: row.section,
      provider: row.provider,
      model: String(row.model ?? ""),
      updatedAt: row.updated_at == null ? null : String(row.updated_at),
    });
  }
  return AI_SECTION_IDS.flatMap((section) => {
    const found = bySection.get(section);
    return found ? [found] : [];
  });
}

export async function getSectionModel(
  tenantId: string,
  section: AiSectionId,
): Promise<{ provider: AiProviderId; model: string } | null> {
  await ensureSectionTable();
  const result = await db.execute({
    sql: `SELECT provider, model FROM ai_section_models
          WHERE tenant_id = ? AND section = ? LIMIT 1`,
    args: [tenantId, section],
  });
  const row = result.rows[0];
  if (!row || !isAiProviderId(row.provider)) return null;
  const model = String(row.model ?? "").trim();
  return model ? { provider: row.provider, model } : null;
}

export async function saveSectionModel(input: {
  tenantId: string;
  section: AiSectionId;
  provider: AiProviderId;
  model: string;
}): Promise<void> {
  await ensureSectionTable();
  await db.execute({
    sql: `INSERT INTO ai_section_models (tenant_id, section, provider, model, updated_at)
          VALUES (?, ?, ?, ?, datetime('now'))
          ON CONFLICT(tenant_id, section) DO UPDATE SET
            provider = excluded.provider,
            model = excluded.model,
            updated_at = datetime('now')`,
    args: [input.tenantId, input.section, input.provider, input.model],
  });
}

export type ProviderModelInfo = { id: string; label: string; ownedBy: string | null };

type ModelCacheEntry = { at: number; models: ProviderModelInfo[] };
const MODEL_CACHE = new Map<string, ModelCacheEntry>();
const MODEL_CACHE_TTL_MS = 5 * 60 * 1000;

type ModelListResult = {
  models: ProviderModelInfo[];
  source: "live" | "cache" | "fallback";
  warning?: string;
};

/**
 * فهرست مدل‌های یک ارائه‌دهنده را از خود سرویس (endpoint سازگار با OpenAI)
 * می‌خواند تا جست‌وجو داینامیک باشد و به یک مدل ثابت قفل نشود.
 */
export async function listProviderModels(
  tenantId: string,
  provider: AiProviderId,
): Promise<ModelListResult> {
  const fallback: ModelListResult = {
    models: [
      {
        id: PROVIDER_DEFAULTS[provider].model,
        label: PROVIDER_DEFAULTS[provider].model,
        ownedBy: PROVIDER_DEFAULTS[provider].label,
      },
    ],
    source: "fallback",
  };

  let config: { apiKey: string; baseUrl: string };
  try {
    const resolved = await getProviderForPing(tenantId, provider);
    config = { apiKey: resolved.apiKey, baseUrl: resolved.baseUrl };
  } catch {
    return { ...fallback, warning: "کلید API این ارائه‌دهنده تنظیم نشده است؛ مدل پیش‌فرض نمایش داده شد." };
  }

  const baseUrl = config.baseUrl.replace(/\/+$/, "");
  const cacheKey = `${provider}|${baseUrl}|${tenantId}`;
  const cached = MODEL_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.at < MODEL_CACHE_TTL_MS) {
    return { models: cached.models, source: "cache" };
  }

  try {
    const response = await fetch(`${baseUrl}/models`, {
      headers: { Authorization: `Bearer ${config.apiKey}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      return {
        ...fallback,
        warning: `فهرست مدل‌ها از ${baseUrl} خوانده نشد (کد ${response.status}).`,
      };
    }
    const payload = (await response.json()) as { data?: unknown };
    const rows = Array.isArray(payload.data) ? payload.data : [];
    const models = rows
      .map((row) => {
        const item = row as Record<string, unknown>;
        const id = typeof item.id === "string" ? item.id.trim() : "";
        if (!id) return null;
        return {
          id,
          label: typeof item.name === "string" && item.name.trim() ? item.name.trim() : id,
          ownedBy: typeof item.owned_by === "string" ? item.owned_by : null,
        } satisfies ProviderModelInfo;
      })
      .filter((item): item is ProviderModelInfo => item !== null)
      .sort((a, b) => a.id.localeCompare(b.id))
      .slice(0, 500);

    if (!models.length) return { ...fallback, warning: "هیچ مدلی از سرویس برگشت داده نشد." };

    MODEL_CACHE.set(cacheKey, { at: Date.now(), models });
    return { models, source: "live" };
  } catch {
    return { ...fallback, warning: "اتصال به فهرست مدل‌ها برقرار نشد؛ مدل پیش‌فرض نمایش داده شد." };
  }
}

export type SectionGenerationResult = {
  content: string;
  provider: AiProviderId;
  model: string;
  source: "section" | "fallback";
};

/**
 * تولید متن با «مدل ارشد همان بخش»؛ اگر آن مدل خطا داد، به زنجیرهٔ
 * ارائه‌دهنده‌های فروشگاه برمی‌گردد تا تولید محتوا متوقف نشود.
 */
export async function generateForSection(
  tenantId: string,
  section: AiSectionId,
  messages: ChatMessage[],
  options: { temperature?: number; maxTokens?: number } = {},
): Promise<SectionGenerationResult> {
  const setting = await getSectionModel(tenantId, section);
  if (setting) {
    try {
      const config = await getProviderForPing(tenantId, setting.provider);
      const content = await callChatCompletion(
        { apiKey: config.apiKey, baseUrl: config.baseUrl },
        setting.model,
        messages,
        options,
      );
      if (content.content) {
        return {
          content: content.content,
          provider: setting.provider,
          model: setting.model,
          source: "section",
        };
      }
    } catch (error) {
      console.warn(`Section model failed for ${section}; falling back.`, error);
    }
  }

  const result = await generateWithFallback(tenantId, messages, options);
  return {
    content: result.content,
    provider: result.provider as AiProviderId,
    model: result.model,
    source: "fallback",
  };
}

async function callChatCompletion(
  config: { apiKey: string; baseUrl: string },
  model: string,
  messages: ChatMessage[],
  options: { temperature?: number; maxTokens?: number },
) {
  const response = await fetch(`${config.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: options.temperature ?? 0.7,
      max_tokens: options.maxTokens ?? 1200,
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`سرویس مدل پاسخ نداد (${response.status}) ${detail.slice(0, 200)}`);
  }
  const payload = (await response.json()) as {
    choices?: { message?: { content?: unknown } }[];
  };
  const content = payload.choices?.[0]?.message?.content;
  return { content: typeof content === "string" ? content.trim() : "" };
}
