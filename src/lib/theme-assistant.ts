import type { ThemeSettings } from "./theme-settings";
import { isThemeColor } from "./theme-settings";

export const THEME_ASSISTANT_SYSTEM_PROMPT = `تو دستیار طراحی پوسته فروشگاه‌های SK Team هستی.
وظیفه تو این است که بر اساس درخواست کاربر، تغییرات رنگ/ظاهر پوسته را پیشنهاد بدهی.

فقط و فقط یک شیء JSON با ساختار زیر برگردان، بدون هیچ متن اضافی:
{
  "reply": "توضیح کوتاه فارسی درباره تغییرات",
  "patch": {
    "primary": "#rrggbb",
    "background": "#rrggbb",
    "text": "#rrggbb",
    "accent": "#rrggbb",
    "card": "#rrggbb",
    "bgImageUrl": "https://...",
    "bgOpacity": 0.85,
    "glassEffect": "none" | "subtle" | "strong"
  }
}

قوانین:
- فقط فیلدهایی که کاربر خواسته را در patch قرار بده. بقیه را حذف کن.
- رنگ‌ها باید کد hex معتبر باشند.
- اگر درخواست نامفهوم بود، patch را خالی {} بگذار و در reply توضیح بده.
- هرگز فیلد اضافی یا متن قبل/بعد از JSON ننویس.`;

export type ThemePatch = Partial<ThemeSettings>;

export type ThemeAssistantReply = {
  reply: string;
  patch: ThemePatch;
};

export function buildThemePreviewVars(theme: ThemeSettings) {
  return {
    "--color-primary": theme.primary,
    "--color-bg": theme.background,
    "--color-text": theme.text,
    "--color-accent": theme.accent,
    "--color-card": theme.card,
    "--color-surface": theme.card,
    "--theme-radius": "0.5rem",
  };
}

export function summarizeThemeChanges(oldTheme: ThemeSettings, newTheme: ThemeSettings): string[] {
  const changes: string[] = [];
  if (oldTheme.primary !== newTheme.primary) changes.push(`رنگ اصلی به ${newTheme.primary} تغییر کرد`);
  if (oldTheme.background !== newTheme.background) changes.push(`پس‌زمینه به ${newTheme.background} تغییر کرد`);
  if (oldTheme.text !== newTheme.text) changes.push(`رنگ متن به ${newTheme.text} تغییر کرد`);
  if (oldTheme.accent !== newTheme.accent) changes.push(`رنگ تاکیدی به ${newTheme.accent} تغییر کرد`);
  if (oldTheme.card !== newTheme.card) changes.push(`رنگ کارت به ${newTheme.card} تغییر کرد`);
  if (oldTheme.bgOpacity !== newTheme.bgOpacity) changes.push(`شفافیت پس‌زمینه به ${newTheme.bgOpacity} تغییر کرد`);
  if (oldTheme.glassEffect !== newTheme.glassEffect) changes.push(`افکت شیشه‌ای به ${newTheme.glassEffect} تغییر کرد`);
  return changes;
}

export function applyThemePatch(theme: ThemeSettings, patch: ThemePatch): ThemeSettings {
  return { ...theme, ...patch };
}

export function isThemePatchEmpty(patch: ThemePatch): boolean {
  return Object.keys(patch).length === 0;
}

function normalizePatch(value: unknown): ThemePatch {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>;
  const patch: ThemePatch = {};
  if (typeof raw.primary === "string" && isThemeColor(raw.primary)) patch.primary = raw.primary;
  if (typeof raw.background === "string" && isThemeColor(raw.background)) patch.background = raw.background;
  if (typeof raw.text === "string" && isThemeColor(raw.text)) patch.text = raw.text;
  if (typeof raw.accent === "string" && isThemeColor(raw.accent)) patch.accent = raw.accent;
  if (typeof raw.card === "string" && isThemeColor(raw.card)) patch.card = raw.card;
  if (typeof raw.bgImageUrl === "string") patch.bgImageUrl = raw.bgImageUrl;
  else if (raw.bgImageUrl === null) patch.bgImageUrl = null;
  if (typeof raw.bgOpacity === "number" && raw.bgOpacity >= 0 && raw.bgOpacity <= 1) patch.bgOpacity = raw.bgOpacity;
  if (raw.glassEffect === "none" || raw.glassEffect === "subtle" || raw.glassEffect === "strong") {
    patch.glassEffect = raw.glassEffect;
  }
  return patch;
}

function normalizeReply(obj: Record<string, unknown>): ThemeAssistantReply {
  const reply = typeof obj.reply === "string" ? obj.reply : "";
  const patch = normalizePatch(obj.patch);
  return { reply, patch };
}

export function parseThemeAssistantReply(content: string): ThemeAssistantReply {
  const trimmed = content.trim();

  try {
    const obj = JSON.parse(trimmed);
    if (obj && typeof obj === "object" && !Array.isArray(obj)) {
      return normalizeReply(obj as Record<string, unknown>);
    }
  } catch { /* ignore */ }

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) {
    try {
      const obj = JSON.parse(fenced[1]);
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        return normalizeReply(obj as Record<string, unknown>);
      }
    } catch { /* ignore */ }
  }

  const inline = trimmed.match(/\{[\s\S]*\}/);
  if (inline) {
    try {
      const obj = JSON.parse(inline[0]);
      if (obj && typeof obj === "object" && !Array.isArray(obj)) {
        return normalizeReply(obj as Record<string, unknown>);
      }
    } catch { /* ignore */ }
  }

  return { reply: trimmed, patch: {} };
}
