export const TENANT_AI_PROVIDER_IDS = ["groq", "mistral", "openrouter", "custom"] as const;

export type TenantAiProviderId = (typeof TENANT_AI_PROVIDER_IDS)[number];

export type TenantAiProvider = {
  provider: TenantAiProviderId;
  enabled: boolean;
  apiKey: string;
  hasKey?: boolean;
  model: string;
  priority: number;
};

export const TENANT_AI_PROVIDER_LABELS: Record<TenantAiProviderId, string> = {
  groq: "Groq",
  mistral: "Mistral AI",
  openrouter: "OpenRouter",
  custom: "API سازگار با OpenAI",
};

export const DEFAULT_TENANT_AI_PROVIDERS: TenantAiProvider[] =
  TENANT_AI_PROVIDER_IDS.map((provider, index) => ({
    provider,
    enabled: false,
    apiKey: "",
    hasKey: false,
    model: provider === "groq"
      ? "llama-3.3-70b-versatile"
      : provider === "mistral"
        ? "mistral-small-latest"
        : provider === "openrouter"
          ? "openai/gpt-4o-mini"
          : "gpt-4o-mini",
    priority: index + 1,
  }));

export function parseTenantAiProviders(value: unknown): TenantAiProvider[] {
  const defaults = new Map(
    DEFAULT_TENANT_AI_PROVIDERS.map((provider) => [provider.provider, provider]),
  );
  const rows = Array.isArray(value) ? value : [];

  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const data = row as Record<string, unknown>;
    if (
      typeof data.provider !== "string" ||
      !TENANT_AI_PROVIDER_IDS.includes(data.provider as TenantAiProviderId)
    ) {
      continue;
    }
    const provider = data.provider as TenantAiProviderId;
    const fallback = defaults.get(provider);
    if (!fallback) continue;
    defaults.set(provider, {
      provider,
      enabled: data.enabled === true || Number(data.enabled) === 1,
      apiKey: typeof data.apiKey === "string" ? data.apiKey : "",
      hasKey: data.hasKey === true || Number(data.hasKey) === 1,
      model: typeof data.model === "string" && data.model ? data.model : fallback.model,
      priority:
        typeof data.priority === "number" && Number.isInteger(data.priority)
          ? data.priority
          : Number.isInteger(Number(data.priority))
            ? Number(data.priority)
            : fallback.priority,
    });
  }

  return [...defaults.values()].sort((a, b) => a.priority - b.priority);
}
