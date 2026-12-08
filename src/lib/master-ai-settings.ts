import "server-only";

import { db } from "@/lib/db";

export const MASTER_AI_SETTINGS_KEY = "master_ai_settings";

export const MASTER_AI_CAPABILITIES = [
  "tenant_settings",
  "storefront_copy",
  "theme",
  "categories",
  "products",
  "content_media",
] as const;

export type MasterAiCapability = (typeof MASTER_AI_CAPABILITIES)[number];

export type MasterAiSettings = {
  enabled: boolean;
  assistantName: string;
  personality: string;
  instructions: string;
  capabilities: MasterAiCapability[];
  temperature: number;
  temperatureLimit: number;
  maxTokens: number;
};

export const DEFAULT_MASTER_AI_SETTINGS: MasterAiSettings = {
  enabled: true,
  assistantName: "دستیار هوشمند مستر",
  personality: "حرفه‌ای، دقیق، خوش‌برخورد و فارسی‌زبان؛ پاسخ‌ها روشن و کاربردی باشند.",
  instructions:
    "در مدیریت اطلاعات فروشگاه‌ها، متن‌های ویترین و منو، دسته‌بندی‌ها، محصولات، رنگ و پوسته و تولید متن محتوا (مقاله، ریلز، توضیح محصول و پاسخ نوبت‌دهی) کمک کن. کد، SQL، HTML، اسکریپت یا تغییرات فنی پیشنهاد/اجرا نکن. اطلاعاتی مثل قیمت، موجودی، نام مالک یا مشخصات احراز هویت را حدس نزن. برای تغییرات، ابتدا پیش‌نمایش دقیق بساز و هیچ تغییر تجاری را بدون تأیید صریح مدیر ذخیره نکن.",
  capabilities: [...MASTER_AI_CAPABILITIES],
  temperature: 0.3,
  temperatureLimit: 2,
  maxTokens: 1200,
};

export function parseMasterAiSettings(value: unknown): MasterAiSettings {
  let parsed: unknown = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return DEFAULT_MASTER_AI_SETTINGS;
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return DEFAULT_MASTER_AI_SETTINGS;
  }
  const data = parsed as Record<string, unknown>;
  const capabilities = Array.isArray(data.capabilities)
    ? data.capabilities.filter(
        (item): item is MasterAiCapability =>
          typeof item === "string" &&
          MASTER_AI_CAPABILITIES.includes(item as MasterAiCapability),
      )
    : [...MASTER_AI_CAPABILITIES];
  const temperature = Number(data.temperature);
  const requestedLimit = Number(data.temperatureLimit);
  const temperatureLimit = Number.isFinite(requestedLimit) && requestedLimit >= 0 && requestedLimit <= 2
    ? requestedLimit
    : DEFAULT_MASTER_AI_SETTINGS.temperatureLimit;
  const maxTokens = Number(data.maxTokens);
  return {
    enabled: data.enabled !== false,
    assistantName:
      typeof data.assistantName === "string" && data.assistantName.trim()
        ? data.assistantName.trim().slice(0, 80)
        : DEFAULT_MASTER_AI_SETTINGS.assistantName,
    personality:
      typeof data.personality === "string"
        ? data.personality.trim().slice(0, 2000)
        : DEFAULT_MASTER_AI_SETTINGS.personality,
    instructions:
      typeof data.instructions === "string"
        ? data.instructions.trim().slice(0, 8000)
        : DEFAULT_MASTER_AI_SETTINGS.instructions,
    capabilities,
    temperatureLimit,
    temperature:
      Number.isFinite(temperature) && temperature >= 0 && temperature <= temperatureLimit
        ? temperature
        : Math.min(DEFAULT_MASTER_AI_SETTINGS.temperature, temperatureLimit),
    maxTokens:
      Number.isInteger(maxTokens) && maxTokens >= 300 && maxTokens <= 4000
        ? maxTokens
        : DEFAULT_MASTER_AI_SETTINGS.maxTokens,
  };
}

export async function getMasterAiSettings(): Promise<MasterAiSettings> {
  const result = await db.execute({
    sql: "SELECT value FROM platform_settings WHERE key = ? LIMIT 1",
    args: [MASTER_AI_SETTINGS_KEY],
  });
  return parseMasterAiSettings(result.rows[0]?.value);
}
