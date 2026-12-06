export const TENANT_AI_PROVIDER_IDS = ["groq", "mistral", "openrouter", "custom"] as const;
export const APINEX_AUTO_MODEL = "auto-free";

export type TenantAiMode = "site" | "secretary" | "general";
export type TenantAiLength = "concise" | "balanced" | "detailed";
export type TenantAiTone = "professional" | "friendly" | "sales" | "expert" | "supportive";
export type TenantAiKnowledge = "catalog" | "business" | "broad";

export type TenantAiConfig = {
  mode: TenantAiMode;
  assistantName: string;
  expertise: string;
  allowedTopics: string;
  forbiddenTopics: string;
  customPrompt: string;
  audience: string;
  tone: TenantAiTone;
  responseLength: TenantAiLength;
  knowledge: TenantAiKnowledge;
  dailyMessageLimit: number;
  allowGeneralKnowledge: boolean;
  requireNoGuessing: boolean;
  citeUncertainty: boolean;
  useCatalog: boolean;
  useContactInfo: boolean;
  contentSeo: boolean;
  contentMarkdown: boolean;
  contentProductPrompt: string;
  contentArticlePrompt: string;
  contentReelPrompt: string;
  allowAiBooking: boolean;
};

export const DEFAULT_TENANT_AI_CONFIG: TenantAiConfig = {
  mode: "site",
  assistantName: "",
  expertise: "",
  allowedTopics: "",
  forbiddenTopics: "",
  customPrompt: "",
  audience: "مشتریان و بازدیدکنندگان سایت",
  tone: "professional",
  responseLength: "balanced",
  knowledge: "business",
  dailyMessageLimit: 30,
  allowGeneralKnowledge: false,
  requireNoGuessing: true,
  citeUncertainty: true,
  useCatalog: true,
  useContactInfo: true,
  contentSeo: true,
  contentMarkdown: true,
  contentProductPrompt:
    "برای محصول یا خدمت، توضیح دقیق و متقاعدکننده فارسی با تمرکز بر کاربرد و مزیت واقعی بنویس.",
  contentArticlePrompt:
    "مقاله آموزشی فارسی و قابل انتشار با مقدمه، تیترهای ساختاریافته، نتیجه‌گیری و بدون ادعای ساختگی بنویس.",
  contentReelPrompt:
    "کپشن کوتاه، قلاب توجه اول، متن روی ویدیو کوتاه و هشتگ‌های کم و مرتبط برای ریلز بنویس.",
  allowAiBooking: false,
};

export function parseTenantAiConfig(
  value: unknown,
  legacy?: {
    mode?: unknown;
    allowedTopics?: unknown;
    customPrompt?: unknown;
  },
): TenantAiConfig {
  let parsed: unknown = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      parsed = {};
    }
  }
  const data =
    parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  const text = (key: keyof TenantAiConfig, fallback = "") =>
    typeof data[key] === "string"
      ? String(data[key]).trim().slice(0, key.includes("Prompt") ? 12000 : 3000)
      : fallback;
  const boolean = (key: keyof TenantAiConfig, fallback: boolean) =>
    typeof data[key] === "boolean" ? data[key] as boolean : fallback;
  const mode =
    data.mode === "secretary" ||
    data.mode === "general" ||
    data.mode === "site"
      ? data.mode
      : legacy?.mode === "secretary" || legacy?.mode === "general"
        ? legacy.mode
        : "site";
  const tone: TenantAiTone =
    data.tone === "friendly" ||
    data.tone === "sales" ||
    data.tone === "expert" ||
    data.tone === "supportive"
      ? data.tone
      : "professional";
  const responseLength: TenantAiLength =
    data.responseLength === "concise" || data.responseLength === "detailed"
      ? data.responseLength
      : "balanced";
  const knowledge: TenantAiKnowledge =
    data.knowledge === "catalog" || data.knowledge === "broad"
      ? data.knowledge
      : "business";
  return {
    mode,
    assistantName: text("assistantName"),
    expertise: text("expertise"),
    allowedTopics: text(
      "allowedTopics",
      typeof legacy?.allowedTopics === "string" ? legacy.allowedTopics : "",
    ),
    forbiddenTopics: text("forbiddenTopics"),
    customPrompt: text(
      "customPrompt",
      typeof legacy?.customPrompt === "string" ? legacy.customPrompt : "",
    ),
    audience: text("audience", DEFAULT_TENANT_AI_CONFIG.audience),
    tone,
    responseLength,
    knowledge,
    dailyMessageLimit:
      typeof data.dailyMessageLimit === "number" &&
      Number.isInteger(data.dailyMessageLimit)
        ? Math.min(500, Math.max(5, data.dailyMessageLimit))
        : DEFAULT_TENANT_AI_CONFIG.dailyMessageLimit,
    allowGeneralKnowledge: boolean(
      "allowGeneralKnowledge",
      DEFAULT_TENANT_AI_CONFIG.allowGeneralKnowledge,
    ),
    requireNoGuessing: boolean(
      "requireNoGuessing",
      DEFAULT_TENANT_AI_CONFIG.requireNoGuessing,
    ),
    citeUncertainty: boolean(
      "citeUncertainty",
      DEFAULT_TENANT_AI_CONFIG.citeUncertainty,
    ),
    useCatalog: boolean("useCatalog", DEFAULT_TENANT_AI_CONFIG.useCatalog),
    useContactInfo: boolean(
      "useContactInfo",
      DEFAULT_TENANT_AI_CONFIG.useContactInfo,
    ),
    contentSeo: boolean("contentSeo", DEFAULT_TENANT_AI_CONFIG.contentSeo),
    contentMarkdown: boolean(
      "contentMarkdown",
      DEFAULT_TENANT_AI_CONFIG.contentMarkdown,
    ),
    contentProductPrompt: text(
      "contentProductPrompt",
      DEFAULT_TENANT_AI_CONFIG.contentProductPrompt,
    ),
    contentArticlePrompt: text(
      "contentArticlePrompt",
      DEFAULT_TENANT_AI_CONFIG.contentArticlePrompt,
    ),
    contentReelPrompt: text(
      "contentReelPrompt",
      DEFAULT_TENANT_AI_CONFIG.contentReelPrompt,
    ),
    allowAiBooking: boolean(
      "allowAiBooking",
      DEFAULT_TENANT_AI_CONFIG.allowAiBooking,
    ),
  };
}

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
