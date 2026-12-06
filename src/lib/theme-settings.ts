export const STOREFRONT_COPY_FIELDS = [
  { key: "heroBadge", label: "نشان بالای عنوان اصلی" },
  { key: "heroCta", label: "متن دکمه اصلی" },
  { key: "allProducts", label: "عنوان «همه کالاها»" },
  { key: "featuredProducts", label: "عنوان بخش محصولات منتخب" },
  { key: "productsCount", label: "عبارت پس از تعداد محصولات" },
  { key: "qualityTitle", label: "عنوان نوار مزیت فروشگاه" },
  { key: "qualityDescription", label: "توضیح نوار مزیت فروشگاه" },
  { key: "footerDescription", label: "توضیح کوتاه فوتر" },
  { key: "trustOneTitle", label: "عنوان مزیت اول" },
  { key: "trustOneDescription", label: "توضیح مزیت اول" },
  { key: "trustTwoTitle", label: "عنوان مزیت دوم" },
  { key: "trustTwoDescription", label: "توضیح مزیت دوم" },
  { key: "trustThreeTitle", label: "عنوان مزیت سوم" },
  { key: "trustThreeDescription", label: "توضیح مزیت سوم" },
] as const;

export type StorefrontCopyKey = (typeof STOREFRONT_COPY_FIELDS)[number]["key"];
export type StorefrontCopy = Partial<Record<StorefrontCopyKey, string>>;

export function parseStorefrontCopy(value: unknown): StorefrontCopy {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const data = value as Record<string, unknown>;
  const allowed = new Set<string>(STOREFRONT_COPY_FIELDS.map((field) => field.key));
  const copy: StorefrontCopy = {};
  for (const [key, raw] of Object.entries(data)) {
    if (!allowed.has(key) || typeof raw !== "string") continue;
    const text = raw.trim();
    if (text && text.length <= 1000) {
      copy[key as StorefrontCopyKey] = text;
    }
  }
  return copy;
}

export function storefrontCopyValue(
  copy: StorefrontCopy | undefined,
  key: StorefrontCopyKey,
  fallback: string,
) {
  return copy?.[key] || fallback;
}

export type ThemeSettings = {
  paletteMode: "preset" | "custom";
  useTemplatePalette: boolean;
  primary: string;
  background: string;
  text: string;
  accent: string;
  card: string;
  surface: string;
  muted: string;
  border: string;
  bgImageUrl: string | null;
  bgOpacity: number;
  glassEffect: "none" | "subtle" | "strong";
  copy: StorefrontCopy;
};

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  paletteMode: "preset",
  useTemplatePalette: true,
  primary: "#d4af37",
  background: "#0a0a0a",
  text: "#ffffff",
  accent: "#e2c16d",
  card: "#151514",
  surface: "#191918",
  muted: "#969387",
  border: "#34332f",
  bgImageUrl: null,
  bgOpacity: 45,
  glassEffect: "strong",
  copy: {},
};

const hexColorPattern = /^#[\da-f]{6}$/i;

export function isThemeColor(value: string): boolean {
  return hexColorPattern.test(value);
}

export function parseThemeSettings(value: unknown): ThemeSettings {
  let parsed: unknown;
  try {
    parsed = typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    throw new Error("تنظیمات رنگ ذخیره‌شده فروشگاه معتبر نیست.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("تنظیمات رنگ ذخیره‌شده فروشگاه معتبر نیست.");
  }

  const settings = parsed as Record<string, unknown>;
  const primary = parseColor(settings.primary, DEFAULT_THEME_SETTINGS.primary);
  const background = parseColor(settings.background, DEFAULT_THEME_SETTINGS.background);
  const text = parseColor(settings.text, DEFAULT_THEME_SETTINGS.text);
  const accent = parseColor(settings.accent, DEFAULT_THEME_SETTINGS.accent);
  const card = parseColor(settings.card, DEFAULT_THEME_SETTINGS.card);
  const surface = parseColor(settings.surface, DEFAULT_THEME_SETTINGS.surface);
  const muted = parseColor(settings.muted, DEFAULT_THEME_SETTINGS.muted);
  const border = parseColor(settings.border, DEFAULT_THEME_SETTINGS.border);
  const bgImageUrl = settings.bgImageUrl;
  const bgOpacity = settings.bgOpacity ?? DEFAULT_THEME_SETTINGS.bgOpacity;
  const glassEffect =
    settings.glassEffect === "none" ||
    settings.glassEffect === "subtle" ||
    settings.glassEffect === "strong"
      ? settings.glassEffect
      : DEFAULT_THEME_SETTINGS.glassEffect;
  const parsedColors = {
    primary,
    background,
    text,
    accent,
    card,
    surface,
    muted,
    border,
  };
  if (
    settings.useTemplatePalette !== undefined &&
    typeof settings.useTemplatePalette !== "boolean"
  ) {
    throw new Error("تنظیمات انتخاب قالب معتبر نیست.");
  }
  const paletteMode =
    settings.paletteMode === "custom" ||
    settings.useTemplatePalette === false
      ? "custom"
      : settings.paletteMode === "preset" ||
          settings.useTemplatePalette === true
        ? "preset"
        : Object.entries(parsedColors).every(
            ([key, color]) =>
              color ===
              DEFAULT_THEME_SETTINGS[key as keyof typeof parsedColors],
          )
          ? "preset"
          : "custom";
  if (
    (bgImageUrl !== undefined &&
      bgImageUrl !== null &&
      (typeof bgImageUrl !== "string" || !isHttpUrl(bgImageUrl))) ||
    typeof bgOpacity !== "number" ||
    !Number.isInteger(bgOpacity) ||
    bgOpacity < 0 ||
    bgOpacity > 100
  ) {
    throw new Error("تنظیمات پس‌زمینه ذخیره‌شده فروشگاه معتبر نیست.");
  }

  return {
    paletteMode,
    useTemplatePalette: paletteMode === "preset",
    primary,
    background,
    text,
    accent,
    card,
    surface,
    muted,
    border,
    bgImageUrl: typeof bgImageUrl === "string" ? bgImageUrl : null,
    bgOpacity,
    glassEffect,
    copy: parseStorefrontCopy(settings.copy),
  };
}

export function getTemplateThemePreset(
  templateId:
    | "luxury"
    | "minimal"
    | "classic"
    | "medical"
    | "tourism"
    | "corporate",
): ThemeSettings {
  const palettes = {
    luxury: {
      primary: "#d4af37",
      background: "#0a0a0a",
      text: "#ffffff",
      accent: "#e2c16d",
      card: "#151514",
      surface: "#191918",
      muted: "#969387",
      border: "#34332f",
    },
    minimal: {
      primary: "#20242a",
      background: "#ffffff",
      text: "#17191c",
      accent: "#5b626a",
      card: "#f7f7f5",
      surface: "#eeeeea",
      muted: "#6b7077",
      border: "#d9dce0",
    },
    classic: {
      primary: "#6e1d2a",
      background: "#f3ead7",
      text: "#451a1a",
      accent: "#a77a3b",
      card: "#fff8e9",
      surface: "#f7ecd8",
      muted: "#795d4f",
      border: "#dcc9ac",
    },
    medical: {
      primary: "#247a9b",
      background: "#f1f8fb",
      text: "#153342",
      accent: "#5bb8c7",
      card: "#ffffff",
      surface: "#e6f2f6",
      muted: "#52717e",
      border: "#c8e0e7",
    },
    tourism: {
      primary: "#e46b36",
      background: "#fff7eb",
      text: "#28251f",
      accent: "#1d9a8a",
      card: "#ffffff",
      surface: "#fcede0",
      muted: "#71675b",
      border: "#ead4bf",
    },
    corporate: {
      primary: "#183b66",
      background: "#f4f6f9",
      text: "#172333",
      accent: "#4878aa",
      card: "#ffffff",
      surface: "#e8edf3",
      muted: "#667383",
      border: "#d1d9e2",
    },
  } as const;
  return {
    ...DEFAULT_THEME_SETTINGS,
    ...palettes[templateId],
    paletteMode: "preset",
  };
}

export function resolveThemeSettings(
  templateId: Parameters<typeof getTemplateThemePreset>[0],
  settings: ThemeSettings,
): ThemeSettings {
  if (!settings.useTemplatePalette || settings.paletteMode === "custom") {
    return settings;
  }
  const preset = getTemplateThemePreset(templateId);
  return {
    ...preset,
    bgImageUrl: settings.bgImageUrl,
    bgOpacity: settings.bgOpacity,
    glassEffect: settings.glassEffect,
    copy: settings.copy,
  };
}

export const getEffectiveThemeSettings = resolveThemeSettings;

function parseColor(value: unknown, fallback: string): string {
  if (value === undefined) {
    return fallback;
  }
  if (typeof value !== "string" || !isThemeColor(value)) {
    throw new Error("تنظیمات رنگ ذخیره‌شده فروشگاه معتبر نیست.");
  }
  return value;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
