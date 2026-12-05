import {
  DEFAULT_THEME_SETTINGS,
  isThemeColor,
  type ThemeSettings,
} from "./theme-settings";

/**
 * دستور سیستمی دستیار پوسته.
 * مدل باید فقط JSON برگرداند تا پیش‌نمایش بتواند بدون حدس و بدون پرش،
 * دقیقاً همان چیزی را نشان دهد که بعداً ذخیره می‌شود.
 */
export const THEME_ASSISTANT_SYSTEM_PROMPT = [
  "تو دستیار طراحی پوستهٔ پنل مدیریت «سکوی مدیریت» هستی.",
  "کاربر به فارسی می‌گوید چه تغییری در ظاهر فروشگاه می‌خواهد (مثلاً «تم سبز کن»، «یکم تیره‌تر»، «متن‌ها طلایی باشد").",
  "تو فقط رنگ‌ها و جلوه‌های پوسته را تغییر می‌دهی؛ هرگز متن، محصول، ماژول یا ساختار سایت را تغییر نمی‌دهی.",
  "پاسخ را همیشه یک شیء JSON خالص برگردان، بدون بلوک کد و بدون هیچ متن بیرونی، دقیقاً با این کلیدها:",
  '{"reply":"یک یا دو جملهٔ فارسی دربارهٔ کاری که انجام دادی","theme":{"primary":"#rrggbb","background":"#rrggbb","text":"#rrggbb","accent":"#rrggbb","card":"#rrggbb","bgOpacity":45,"glassEffect":"strong"}}',
  "قواعد سخت‌گیرانه:",
  "1) هر رنگ باید کد هگز شش‌رقمی با # باشد؛ نام رنگ یا rgb ننویس.",
  "2) فقط کلیدهایی را که واقعاً تغییر می‌دهی برگردان؛ بقیه را حذف کن.",
  "3) تغییر را از روی «تم فعلی» که در پیام سیستمی بعدی می‌آید حساب کن؛ برای «کمی تیره‌تر» همان مقدار را تنظیم کن، نه یک رنگ تصادفی.",
  "4) bgOpacity عدد صحیح بین ۰ تا ۱۰۰ است.",
  "5) glassEffect فقط یکی از none، subtle، strong.",
  "6) اگر درخواست کاربر به پوسته مربوط نیست، theme را خالی بگذار و در reply بگو که فقط تغییرات پوسته را انجام می‌دهی.",
  "7) کنتراست متن و پس‌زمینه را رعایت کن تا متن خوانا بماند.",
].join("\n");

export type ThemeColorKey = "primary" | "background" | "text" | "accent" | "card";

export type ThemePatch = {
  [K in ThemeColorKey]?: string;
} & {
  bgOpacity?: number;
  glassEffect?: ThemeSettings["glassEffect"];
};

export type ThemeAssistantReply = {
  reply: string;
  patch: ThemePatch;
};

const COLOR_KEYS: ThemeColorKey[] = [
  "primary",
  "background",
  "text",
  "accent",
  "card",
];

const GLASS_VALUES: ThemeSettings["glassEffect"][] = ["none", "subtle", "strong"];

/**
 * اولین شیء JSON متعادل را از یک متن بیرون می‌کشد.
 * مدل‌ها گاهی ```json می‌گذارند یا جمله‌ای قبل/بعد JSON می‌نویسند؛
 * این تابع هر دو حالت را تحمل می‌کند و هیچ‌وقت throw نمی‌کند.
 */
export function extractJsonObject(raw: string): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;

  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const source = fenced ? fenced[1] : raw;

  const start = source.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < source.length; index += 1) {
    const char = source[index];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (char === "\\") {
        escaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === "{") depth += 1;
    if (char === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }

  return null;
}

function normalizeHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!isThemeColor(trimmed)) return null;
  return trimmed.toLowerCase();
}

function parsePatch(value: unknown): ThemePatch {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const record = value as Record<string, unknown>;
  const patch: ThemePatch = {};

  for (const key of COLOR_KEYS) {
    const color = normalizeHex(record[key]);
    if (color) patch[key] = color;
  }

  const opacity = record.bgOpacity;
  const opacityNumber =
    typeof opacity === "number" ? opacity : Number.parseInt(String(opacity ?? ""), 10);
  if (Number.isInteger(opacityNumber) && opacityNumber >= 0 && opacityNumber <= 100) {
    patch.bgOpacity = opacityNumber;
  }

  if (typeof record.glassEffect === "string") {
    const glass = record.glassEffect.trim() as ThemeSettings["glassEffect"];
    if (GLASS_VALUES.includes(glass)) patch.glassEffect = glass;
  }

  return patch;
}

/**
 * پاسخ مدل را به { reply, patch } تبدیل می‌کند.
 * اگر مدل JSON معتبر نداد، متن خام به‌عنوان reply برمی‌گردد و patch خالی می‌ماند؛
 * یعنی پیش‌نمایش هرگز روی دادهٔ نامعتبر ساخته نمی‌شود.
 */
export function parseThemeAssistantReply(raw: unknown): ThemeAssistantReply {
  const text = typeof raw === "string" ? raw : "";
  const jsonText = extractJsonObject(text);

  if (jsonText) {
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      const reply =
        typeof parsed.reply === "string" && parsed.reply.trim()
          ? parsed.reply.trim().slice(0, 1000)
          : "";
      return { reply, patch: parsePatch(parsed.theme) };
    } catch {
      // می‌افتد به حالت متن خام
    }
  }

  return { reply: text.trim().slice(0, 1000), patch: {} };
}

export function applyThemePatch(base: ThemeSettings, patch: ThemePatch): ThemeSettings {
  const next: ThemeSettings = { ...base };

  for (const key of COLOR_KEYS) {
    const color = patch[key];
    if (color && isThemeColor(color)) next[key] = color;
  }
  if (typeof patch.bgOpacity === "number") next.bgOpacity = patch.bgOpacity;
  if (patch.glassEffect && GLASS_VALUES.includes(patch.glassEffect)) {
    next.glassEffect = patch.glassEffect;
  }

  return next;
}

export function isThemePatchEmpty(patch: ThemePatch): boolean {
  return Object.keys(patch).length === 0;
}

const CHANGE_LABELS: Record<ThemeColorKey, string> = {
  primary: "رنگ اصلی",
  background: "پس‌زمینه",
  text: "رنگ متن",
  accent: "رنگ تاکیدی",
  card: "رنگ کارت",
};

export function summarizeThemeChanges(
  before: ThemeSettings,
  after: ThemeSettings,
): string[] {
  const changes: string[] = [];

  for (const key of COLOR_KEYS) {
    if (before[key] !== after[key]) {
      changes.push(`${CHANGE_LABELS[key]}: ${before[key]} → ${after[key]}`);
    }
  }
  if (before.bgOpacity !== after.bgOpacity) {
    changes.push(`شفافیت پس‌زمینه: ${before.bgOpacity}٪ → ${after.bgOpacity}٪`);
  }
  if (before.glassEffect !== after.glassEffect) {
    changes.push(`جلوهٔ شیشه‌ای: ${before.glassEffect} → ${after.glassEffect}`);
  }
  if (before.bgImageUrl !== after.bgImageUrl) {
    changes.push(after.bgImageUrl ? "عکس پس‌زمینه تنظیم شد" : "عکس پس‌زمینه حذف شد");
  }

  return changes;
}

/**
 * متغیرهای CSS پیش‌نمایش.
 * عمداً هم نام‌های فروشگاه (--color-*) و هم نام‌های پیشوندی (--theme-*) تولید می‌شوند
 * تا کارت پیش‌نمایش و هر بخش دیگر پنل از یک منبع حقیقت تغذیه شوند.
 */
export function buildThemePreviewVars(theme: ThemeSettings): Record<string, string> {
  const radius =
    theme.glassEffect === "strong" ? "18px" : theme.glassEffect === "subtle" ? "12px" : "2px";

  return {
    "--color-primary": theme.primary,
    "--color-accent": theme.accent,
    "--color-card": theme.card,
    "--color-text": theme.text,
    "--color-background": theme.background,
    "--theme-primary": theme.primary,
    "--theme-accent": theme.accent,
    "--theme-card": theme.card,
    "--theme-text": theme.text,
    "--theme-background": theme.background,
    "--theme-radius": radius,
    "--theme-bg-image": theme.bgImageUrl ? `url("${theme.bgImageUrl}")` : "none",
    "--theme-bg-opacity": String(theme.bgOpacity / 100),
  };
}

export const THEME_ASSISTANT_FALLBACK: ThemeSettings = DEFAULT_THEME_SETTINGS;
