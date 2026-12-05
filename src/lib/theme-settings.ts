export type ThemeSettings = {
  primary: string;
  background: string;
  text: string;
  accent: string;
  card: string;
  bgImageUrl?: string | null;
  bgOpacity: number;
  glassEffect: "none" | "subtle" | "strong";
};

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  primary: "#d6ad56",
  background: "#10100f",
  text: "#f5f2e9",
  accent: "#e2c16d",
  card: "#151514",
  bgImageUrl: null,
  bgOpacity: 0.85,
  glassEffect: "subtle",
};

export function isThemeColor(color: string): boolean {
  return /^#([0-9A-F]{3}){1,2}$/i.test(color);
}

export function parseThemeSettings(value: unknown): ThemeSettings {
  let parsed: unknown;
  try {
    parsed = typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    return DEFAULT_THEME_SETTINGS;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return DEFAULT_THEME_SETTINGS;
  }
  const raw = parsed as Record<string, unknown>;
  const color = (key: keyof ThemeSettings, fallback: string): string => {
    const v = raw[key];
    return typeof v === "string" && isThemeColor(v) ? v : fallback;
  };
  return {
    primary: color("primary", DEFAULT_THEME_SETTINGS.primary),
    background: color("background", DEFAULT_THEME_SETTINGS.background),
    text: color("text", DEFAULT_THEME_SETTINGS.text),
    accent: color("accent", DEFAULT_THEME_SETTINGS.accent),
    card: color("card", DEFAULT_THEME_SETTINGS.card),
    bgImageUrl:
      typeof raw.bgImageUrl === "string"
        ? raw.bgImageUrl
        : raw.bgImageUrl === null
          ? null
          : DEFAULT_THEME_SETTINGS.bgImageUrl,
    bgOpacity:
      typeof raw.bgOpacity === "number" && raw.bgOpacity >= 0 && raw.bgOpacity <= 1
        ? raw.bgOpacity
        : DEFAULT_THEME_SETTINGS.bgOpacity,
    glassEffect:
      raw.glassEffect === "none" || raw.glassEffect === "subtle" || raw.glassEffect === "strong"
        ? raw.glassEffect
        : DEFAULT_THEME_SETTINGS.glassEffect,
  };
}
