export const TENANT_AI_PROVIDERS = [
  "openai",
  "openrouter",
  "anthropic",
  "google",
  "groq",
  "deepseek",
] as const;

export type TenantAiProviderName = (typeof TENANT_AI_PROVIDERS)[number] | string;

export type TenantAiProvider = {
  provider: TenantAiProviderName;
  enabled: boolean;
  apiKey: string;
  hasKey: boolean;
  model: string;
  priority: number;
};

export function parseTenantAiProviders(value: unknown): TenantAiProvider[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((row): row is Record<string, unknown> => !!row && typeof row === "object" && !Array.isArray(row))
    .map((row) => ({
      provider: typeof row.provider === "string" ? row.provider : "openai",
      enabled: row.enabled === true,
      apiKey: typeof row.apiKey === "string" ? row.apiKey : "",
      hasKey: row.hasKey === true,
      model: typeof row.model === "string" ? row.model : "",
      priority: typeof row.priority === "number" ? row.priority : 0,
    }))
    .sort((a, b) => a.priority - b.priority);
}
