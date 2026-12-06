import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase";
import type { TenantAiProvider } from "@/lib/tenant-ai";

/**
 * The AI section keeps every setting in Supabase (Postgres), not in Turso:
 * `ai_providers` holds the provider keys/models of every tenant,
 * `ai_section_models` picks the preferred model for each content section and
 * `ai_personas` stores the assistant persona of every shop.
 *
 * Apply `supabase/migrations/*_ai_section.sql` once per project; the tables are
 * only reachable with the service-role key, so row level security denies
 * anonymous and authenticated reads.
 */

const PROVIDERS_TABLE = "ai_providers";
const SECTIONS_TABLE = "ai_section_models";
const PERSONAS_TABLE = "ai_personas";

type SupabaseAdmin = Awaited<ReturnType<typeof getSupabaseAdminClient>>;

type QueryError = { message: string } | null;
type ListResult = { data: unknown[] | null; error: QueryError };
type SingleResult = { data: unknown | null; error: QueryError };

type FilterBuilder = PromiseLike<ListResult> & {
  order(column: string, options: { ascending: boolean }): PromiseLike<ListResult>;
  maybeSingle(): PromiseLike<SingleResult>;
};

type TableClient = {
  select(columns?: string): {
    eq(column: string, value: string): FilterBuilder;
    in(column: string, values: string[]): FilterBuilder;
  };
  upsert(
    row: Record<string, unknown>,
    options: { onConflict: string },
  ): PromiseLike<{ error: QueryError }>;
};

/**
 * The AI tables are created by `supabase/migrations` and are not part of the
 * generated Supabase types, so queries go through this narrow signature
 * instead of collapsing every selected column into `never`.
 */
function table(supabase: SupabaseAdmin, name: string): TableClient {
  return supabase.from(name) as unknown as TableClient;
}

export type AiProviderKind = "openai" | "anthropic" | "google";

export type AiProviderDefinition = {
  id: string;
  label: string;
  kind: AiProviderKind;
  baseUrl: string;
  defaultModel: string;
};

export const AI_PROVIDERS: AiProviderDefinition[] = [
  {
    id: "groq",
    label: "Groq",
    kind: "openai",
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "llama-3.3-70b-versatile",
  },
  {
    id: "mistral",
    label: "Mistral",
    kind: "openai",
    baseUrl: "https://api.mistral.ai/v1",
    defaultModel: "mistral-small-latest",
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    kind: "openai",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
  },
  {
    id: "openai",
    label: "OpenAI",
    kind: "openai",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
  },
  {
    id: "custom",
    label: "API سازگار با OpenAI",
    kind: "openai",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    kind: "openai",
    baseUrl: "https://api.deepseek.com/v1",
    defaultModel: "deepseek-chat",
  },
  {
    id: "anthropic",
    label: "Anthropic",
    kind: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    defaultModel: "claude-3-5-haiku-20241022",
  },
  {
    id: "google",
    label: "Google Gemini",
    kind: "google",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
    defaultModel: "gemini-1.5-flash",
  },
];

export function findProviderDefinition(id: string): AiProviderDefinition | undefined {
  const provider = id.trim().toLowerCase();
  return AI_PROVIDERS.find((item) => item.id === provider);
}

export type AiSectionDefinition = { id: string; label: string; hint: string };

export const AI_SECTIONS: AiSectionDefinition[] = [
  {
    id: "article",
    label: "مقاله",
    hint: "مقالهٔ بلند فروشگاه با تیتر، لید و بخش‌بندی",
  },
  {
    id: "reel",
    label: "ریلز",
    hint: "سناریو و متن کوتاه ویدیوی ریلز با هشتگ",
  },
  {
    id: "product",
    label: "محصول",
    hint: "توضیح و مزیت‌های محصول برای صفحهٔ خرید",
  },
  {
    id: "seo",
    label: "سئو",
    hint: "عنوان، توضیح متا و کلیدواژه‌های صفحه",
  },
  {
    id: "theme",
    label: "پوسته",
    hint: "پیشنهاد پالت رنگ و لحن ظاهری فروشگاه",
  },
  {
    id: "chat",
    label: "گفت‌وگو",
    hint: "پاسخ‌گویی دستیار به مشتری",
  },
];

export function isSectionId(value: string): boolean {
  return AI_SECTIONS.some((section) => section.id === value);
}

export type AiProviderRow = {
  tenantId: string;
  provider: string;
  model: string;
  apiKey: string;
  baseUrl: string;
  enabled: boolean;
  priority: number;
  updatedAt: string | null;
};

function readString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function mapProviderRow(row: Record<string, unknown>): AiProviderRow {
  return {
    tenantId: readString(row.tenant_id),
    provider: readString(row.provider),
    model: readString(row.model),
    apiKey: readString(row.api_key).trim(),
    baseUrl: readString(row.base_url).trim(),
    enabled: row.enabled === true,
    priority: typeof row.priority === "number" ? row.priority : 0,
    updatedAt: row.updated_at == null ? null : String(row.updated_at),
  };
}

export async function getProviderRows(tenantId: string): Promise<AiProviderRow[]> {
  const supabase = await getSupabaseAdminClient();
  const { data, error } = await table(supabase, PROVIDERS_TABLE)
    .select("tenant_id, provider, model, api_key, base_url, enabled, priority, updated_at")
    .eq("tenant_id", tenantId)
    .order("priority", { ascending: true });

  if (error) {
    console.error("Reading ai_providers failed", error.message);
    return [];
  }

  const rows = data ?? [];
  return rows.map((row) => mapProviderRow(row as Record<string, unknown>));
}

export async function getProvidersForTenants(
  tenantIds: string[],
): Promise<Map<string, TenantAiProvider[]>> {
  const grouped = new Map<string, TenantAiProvider[]>();
  if (tenantIds.length === 0) return grouped;

  const supabase = await getSupabaseAdminClient();
  const { data, error } = await table(supabase, PROVIDERS_TABLE)
    .select("tenant_id, provider, model, api_key, enabled, priority")
    .in("tenant_id", tenantIds)
    .order("priority", { ascending: true });

  if (error) {
    console.error("Reading ai_providers failed", error.message);
    return grouped;
  }

  for (const raw of data ?? []) {
    const row = raw as Record<string, unknown>;
    const tenantId = readString(row.tenant_id);
    if (!tenantId) continue;
    const list = grouped.get(tenantId) ?? [];
    list.push({
      provider: readString(row.provider),
      enabled: row.enabled === true,
      apiKey: "",
      hasKey: readString(row.api_key).trim().length > 0,
      model: readString(row.model),
      priority: typeof row.priority === "number" ? row.priority : 0,
    });
    grouped.set(tenantId, list);
  }

  return grouped;
}

export async function upsertProviderRow(input: {
  tenantId: string;
  provider: string;
  model: string;
  apiKey?: string;
  baseUrl?: string;
  enabled?: boolean;
  priority?: number;
}): Promise<void> {
  const supabase = await getSupabaseAdminClient();
  const payload: Record<string, unknown> = {
    tenant_id: input.tenantId,
    provider: input.provider,
    model: input.model,
    enabled: input.enabled ?? true,
    updated_at: new Date().toISOString(),
  };
  if (input.apiKey !== undefined) payload.api_key = input.apiKey;
  if (input.baseUrl !== undefined) payload.base_url = input.baseUrl;
  if (input.priority !== undefined) payload.priority = input.priority;

  const { error } = await table(supabase, PROVIDERS_TABLE).upsert(payload, {
    onConflict: "tenant_id,provider",
  });

  if (error) {
    throw new Error(`ذخیرهٔ سرویس‌دهنده انجام نشد: ${error.message}`);
  }
}

export type AiSectionSetting = {
  section: string;
  provider: string;
  model: string;
  updatedAt: string | null;
};

export async function getSectionSettings(tenantId: string): Promise<AiSectionSetting[]> {
  const supabase = await getSupabaseAdminClient();
  const { data, error } = await table(supabase, SECTIONS_TABLE)
    .select("section, provider, model, updated_at")
    .eq("tenant_id", tenantId);

  if (error) {
    console.error("Reading ai_section_models failed", error.message);
    return [];
  }

  return (data ?? []).map((raw) => {
    const row = raw as Record<string, unknown>;
    return {
      section: readString(row.section),
      provider: readString(row.provider),
      model: readString(row.model),
      updatedAt: row.updated_at == null ? null : String(row.updated_at),
    };
  });
}

export async function upsertSectionSetting(input: {
  tenantId: string;
  section: string;
  provider: string;
  model: string;
}): Promise<void> {
  const supabase = await getSupabaseAdminClient();
  const { error } = await table(supabase, SECTIONS_TABLE).upsert(
    {
      tenant_id: input.tenantId,
      section: input.section,
      provider: input.provider,
      model: input.model,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id,section" },
  );

  if (error) {
    throw new Error(`ذخیرهٔ مدل بخش انجام نشد: ${error.message}`);
  }
}

export type AiPersonaMode = "site" | "secretary" | "general";

export type AiPersona = {
  mode: AiPersonaMode;
  allowedTopics: string;
  customPrompt: string;
};

export const DEFAULT_AI_PERSONA: AiPersona = {
  mode: "site",
  allowedTopics: "",
  customPrompt: "",
};

export function parsePersonaMode(value: unknown): AiPersonaMode {
  return value === "secretary" || value === "general" ? value : "site";
}

export async function getPersona(tenantId: string): Promise<AiPersona> {
  const supabase = await getSupabaseAdminClient();
  const { data, error } = await table(supabase, PERSONAS_TABLE)
    .select("mode, allowed_topics, custom_prompt")
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (error) {
    console.error("Reading ai_personas failed", error.message);
    return DEFAULT_AI_PERSONA;
  }
  if (!data) return DEFAULT_AI_PERSONA;

  const row = data as Record<string, unknown>;
  return {
    mode: parsePersonaMode(row.mode),
    allowedTopics: readString(row.allowed_topics),
    customPrompt: readString(row.custom_prompt),
  };
}

export async function getPersonasForTenants(
  tenantIds: string[],
): Promise<Map<string, AiPersona>> {
  const grouped = new Map<string, AiPersona>();
  if (tenantIds.length === 0) return grouped;

  const supabase = await getSupabaseAdminClient();
  const { data, error } = await table(supabase, PERSONAS_TABLE)
    .select("tenant_id, mode, allowed_topics, custom_prompt")
    .in("tenant_id", tenantIds);

  if (error) {
    console.error("Reading ai_personas failed", error.message);
    return grouped;
  }

  for (const raw of data ?? []) {
    const row = raw as Record<string, unknown>;
    const tenantId = readString(row.tenant_id);
    if (!tenantId) continue;
    grouped.set(tenantId, {
      mode: parsePersonaMode(row.mode),
      allowedTopics: readString(row.allowed_topics),
      customPrompt: readString(row.custom_prompt),
    });
  }

  return grouped;
}

export async function upsertPersona(input: {
  tenantId: string;
  mode: AiPersonaMode;
  allowedTopics: string;
  customPrompt: string;
}): Promise<void> {
  const supabase = await getSupabaseAdminClient();
  const { error } = await table(supabase, PERSONAS_TABLE).upsert(
    {
      tenant_id: input.tenantId,
      mode: input.mode,
      allowed_topics: input.allowedTopics,
      custom_prompt: input.customPrompt,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id" },
  );

  if (error) {
    throw new Error(`ذخیرهٔ تنظیمات شخصیت انجام نشد: ${error.message}`);
  }
}

export type AiModelInfo = { id: string; label: string; ownedBy: string | null };

export async function listProviderModels(input: {
  provider: string;
  apiKey: string;
  baseUrl?: string;
}): Promise<AiModelInfo[]> {
  const definition = findProviderDefinition(input.provider);
  if (!definition) {
    throw new Error("سرویس‌دهندهٔ انتخاب‌شده شناخته نشد.");
  }
  const apiKey = input.apiKey.trim();
  if (!apiKey) {
    throw new Error(`کلید ${definition.label} ثبت نشده است.`);
  }
  const baseUrl = (input.baseUrl?.trim() || definition.baseUrl).replace(/\/+$/, "");

  if (definition.kind === "google") {
    const response = await fetch(`${baseUrl}/models?key=${encodeURIComponent(apiKey)}`);
    if (!response.ok) {
      throw new Error(`Google ${response.status}: ${(await response.text()).slice(0, 200)}`);
    }
    const payload = (await response.json()) as {
      models?: Array<{ name?: string; displayName?: string }>;
    };
    return (payload.models ?? [])
      .filter((model) => typeof model.name === "string" && !model.name.includes("embedding"))
      .map((model) => {
        const id = String(model.name).replace(/^models\//, "");
        return { id, label: model.displayName ? String(model.displayName) : id, ownedBy: "google" };
      });
  }

  const headers: Record<string, string> =
    definition.kind === "anthropic"
      ? { "x-api-key": apiKey, "anthropic-version": "2023-06-01" }
      : { Authorization: `Bearer ${apiKey}` };

  const response = await fetch(`${baseUrl}/models`, { headers });
  if (!response.ok) {
    throw new Error(
      `${definition.label} ${response.status}: ${(await response.text()).slice(0, 200)}`,
    );
  }

  const payload = (await response.json()) as {
    data?: Array<{ id?: string; display_name?: string; owned_by?: string }>;
  };

  return (payload.data ?? [])
    .filter((model) => typeof model.id === "string")
    .map((model) => ({
      id: String(model.id),
      label: model.display_name ? String(model.display_name) : String(model.id),
      ownedBy: model.owned_by ? String(model.owned_by) : null,
    }));
}
