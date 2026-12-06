export type AiTier = "free" | "paid" | "all";

export type AiStudioSectionId =
  | "master_home"
  | "storefront_home"
  | "texts"
  | "menu"
  | "theme"
  | "css"
  | "media"
  | "code";

export type AiStudioSection = {
  id: AiStudioSectionId;
  label: string;
  description: string;
  duties: string;
  sensitive: boolean;
  defaultProvider: string;
  defaultModel: string;
  defaultTier: AiTier;
};

export const AI_STUDIO_SECTIONS: AiStudioSection[] = [
  {
    id: "master_home",
    label: "صفحه اصلی پنل مادر",
    description: "متن خوش‌آمد و راهنمای صفحه اول ادمین مستر",
    duties:
      "متن خوش‌آمد، خلاصه وضعیت فروشگاه‌ها و راهنمای صفحه اصلی پنل مادر را می‌نویسد؛ مستقل از فروشگاه‌ها.",
    sensitive: false,
    defaultProvider: "groq",
    defaultModel: "llama-3.3-70b-versatile",
    defaultTier: "free",
  },
  {
    id: "storefront_home",
    label: "صفحه اصلی فروشگاه",
    description: "تیتر هیرو، زیرتیتر و معرفی صفحه اول",
    duties:
      "تیتر هیرو، زیرتیتر و معرفی کوتاه صفحه اول فروشگاه را با لحن برند می‌نویسد.",
    sensitive: false,
    defaultProvider: "google",
    defaultModel: "gemini-2.0-flash",
    defaultTier: "free",
  },
  {
    id: "texts",
    label: "متن‌های سایت",
    description: "بازنویسی متن‌های ثابت سایت",
    duties:
      "متن‌های ثابت سایت را کوتاه، فارسی روان و یکدست بازنویسی می‌کند.",
    sensitive: false,
    defaultProvider: "groq",
    defaultModel: "llama-3.3-70b-versatile",
    defaultTier: "free",
  },
  {
    id: "menu",
    label: "منو و چیدمان",
    description: "ترتیب، نام و لینک آیتم‌های منوی سایت",
    duties:
      "ساختار منو را پیشنهاد می‌دهد: عنوان کوتاه، ترتیب منطقی و لینک درست هر آیتم.",
    sensitive: true,
    defaultProvider: "deepseek",
    defaultModel: "deepseek-chat",
    defaultTier: "free",
  },
  {
    id: "theme",
    label: "رنگ و ظاهر",
    description: "پالت رنگ و کنتراست",
    duties:
      "پالت رنگ را با کنتراست خوانا پیشنهاد می‌دهد و خروجی را به صورت JSON با کلیدهای primary، background، text، accent و card می‌دهد.",
    sensitive: true,
    defaultProvider: "google",
    defaultModel: "gemini-2.0-flash",
    defaultTier: "free",
  },
  {
    id: "css",
    label: "CSS و طراحی نوشتاری",
    description: "CSS سفارشی و ریزتنظیم‌های ظاهری",
    duties:
      "CSS کوتاه و امن می‌نویسد؛ فقط متغیرهای رنگ، فاصله، گردی گوشه و تایپوگرافی.",
    sensitive: true,
    defaultProvider: "anthropic",
    defaultModel: "claude-3-7-sonnet-latest",
    defaultTier: "paid",
  },
  {
    id: "media",
    label: "عکس، لوگو و ویدئو",
    description: "تولید تصویر، لوگو و بستهٔ سناریو",
    duties:
      "پرامپت تصویر و لوگو را دقیق می‌نویسد و برای ویدئو و گیف بستهٔ سناریو می‌سازد.",
    sensitive: false,
    defaultProvider: "openai",
    defaultModel: "gpt-image-1",
    defaultTier: "paid",
  },
  {
    id: "code",
    label: "کد و ساختار سایت",
    description: "پچ کد و تغییر ساختار",
    duties:
      "تغییرات ساختاری را به صورت پچ متنی با مسیر فایل می‌نویسد؛ اعمال نهایی دستی است.",
    sensitive: true,
    defaultProvider: "anthropic",
    defaultModel: "claude-3-7-sonnet-latest",
    defaultTier: "paid",
  },
];

export function findSection(id: string): AiStudioSection | undefined {
  return AI_STUDIO_SECTIONS.find((section) => section.id === id);
}

export function isSectionId(value: string): value is AiStudioSectionId {
  return AI_STUDIO_SECTIONS.some((section) => section.id === value);
}

export type ModelOption = {
  id: string;
  label: string;
  provider: string;
  tier: "free" | "paid";
};

export const STUDIO_MODELS: ModelOption[] = [
  { id: "llama-3.3-70b-versatile", label: "Llama 3.3 70B (Groq)", provider: "groq", tier: "free" },
  { id: "llama-3.1-8b-instant", label: "Llama 3.1 8B (Groq)", provider: "groq", tier: "free" },
  { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash", provider: "google", tier: "free" },
  { id: "mistral-small-latest", label: "Mistral Small", provider: "mistral", tier: "free" },
  { id: "deepseek-chat", label: "DeepSeek Chat", provider: "deepseek", tier: "free" },
  { id: "openai/gpt-4o-mini", label: "GPT-4o mini (OpenRouter)", provider: "openrouter", tier: "free" },
  { id: "gpt-4o-mini", label: "GPT-4o mini", provider: "openai", tier: "paid" },
  { id: "gpt-4o", label: "GPT-4o", provider: "openai", tier: "paid" },
  { id: "gpt-image-1", label: "GPT Image 1", provider: "openai", tier: "paid" },
  { id: "claude-3-7-sonnet-latest", label: "Claude 3.7 Sonnet", provider: "anthropic", tier: "paid" },
  { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro", provider: "google", tier: "paid" },
  { id: "imagen-3.0-generate-002", label: "Imagen 3", provider: "google", tier: "paid" },
];

export function filterModels(
  models: ModelOption[],
  tier: AiTier,
  search = "",
): ModelOption[] {
  const term = search.trim().toLowerCase();
  return models.filter((model) => {
    if (tier !== "all" && model.tier !== tier) return false;
    if (!term) return true;
    return (
      model.label.toLowerCase().includes(term) ||
      model.id.toLowerCase().includes(term) ||
      model.provider.includes(term)
    );
  });
}

export type AgentConfig = {
  section: AiStudioSectionId;
  provider: string;
  model: string;
  tier: AiTier;
  temperature: number;
  personaPrompt: string;
  duties: string;
  enabled: boolean;
  updatedAt: string | null;
};

export function defaultAgent(section: AiStudioSection): AgentConfig {
  return {
    section: section.id,
    provider: section.defaultProvider,
    model: section.defaultModel,
    tier: section.defaultTier,
    temperature: 0.6,
    personaPrompt: `تو متخصص «${section.label}» در پنل مدیریت مادر هستی.`,
    duties: section.duties,
    enabled: true,
    updatedAt: null,
  };
}

export function defaultAgents(): AgentConfig[] {
  return AI_STUDIO_SECTIONS.map(defaultAgent);
}

export type MasterPersona = { prompt: string; duties: string; tone: string };

export type StudioSettings = {
  autoRefreshEnabled: boolean;
  autoRefreshHours: number;
  catalogTier: AiTier;
  masterPersona: MasterPersona;
  lastCatalogSync: string | null;
  siteBaseUrl: string;
};

export const DEFAULT_MASTER_PERSONA: MasterPersona = {
  prompt:
    "تو مدیر هوشمند پنل مادر فروشگاه‌ها هستی. کوتاه، دقیق و فارسی پاسخ بده و هیچ تغییری را بدون تأیید مالک سایت اعمال نکن.",
  duties:
    "راهبری بخش هوش مصنوعی، بررسی وضعیت فروشگاه‌ها و آماده‌سازی تغییرات برای تأیید مالک.",
  tone: "رسمی و کوتاه",
};

export const DEFAULT_STUDIO_SETTINGS: StudioSettings = {
  autoRefreshEnabled: true,
  autoRefreshHours: 8,
  catalogTier: "all",
  masterPersona: DEFAULT_MASTER_PERSONA,
  lastCatalogSync: null,
  siteBaseUrl: "",
};

export function parseTier(value: unknown): AiTier {
  return value === "free" || value === "paid" ? value : "all";
}

export function isCatalogDue(
  settings: StudioSettings,
  now = Date.now(),
): boolean {
  if (!settings.autoRefreshEnabled) return false;
  if (!settings.lastCatalogSync) return true;
  const last = new Date(settings.lastCatalogSync).getTime();
  if (Number.isNaN(last)) return true;
  return now - last >= settings.autoRefreshHours * 60 * 60 * 1000;
}
