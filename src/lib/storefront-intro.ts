import { isDecorationIndustry, type DecorationIndustry } from "./storefront-decorations";

export const INTRO_SCENES = [
  { id: "halo", label: "هاله نور" },
  { id: "orbit", label: "مدار چرخان" },
  { id: "pulse", label: "ضربان" },
  { id: "reveal", label: "پرده سینمایی" },
  { id: "comet", label: "دنباله ستاره" },
  { id: "scanner", label: "پویش نور" },
  { id: "ripple", label: "موج دایره‌ای" },
  { id: "prism", label: "منشور" },
  { id: "tunnel", label: "تونل نور" },
  { id: "wave", label: "امواج شناور" },
] as const;

export const INTRO_MOTIONS = [
  { id: "zoom", label: "ظهور آرام" },
  { id: "rise", label: "طلوع" },
  { id: "flip", label: "چرخش سه‌بعدی" },
  { id: "focus", label: "فوکوس" },
  { id: "bounce", label: "فرود" },
] as const;

type Scene = (typeof INTRO_SCENES)[number]["id"];
type Motion = (typeof INTRO_MOTIONS)[number]["id"];
export type IntroStyle = `${Scene}-${Motion}`;

export const INTRO_STYLES: { id: IntroStyle; label: string }[] =
  INTRO_SCENES.flatMap((scene) => INTRO_MOTIONS.map((motion) => ({
    id: `${scene.id}-${motion.id}`,
    label: `${scene.label} — ${motion.label}`,
  })));

export type StorefrontIntroSettings = {
  enabled: boolean;
  industry: DecorationIndustry;
  style: IntroStyle;
  duration: number;
  sound: boolean;
};

export const DEFAULT_INTRO: StorefrontIntroSettings = {
  enabled: false,
  industry: "general",
  style: "halo-zoom",
  duration: 4,
  sound: false,
};

export function isIntroStyle(value: unknown): value is StorefrontIntroSettings["style"] {
  return INTRO_STYLES.some((style) => style.id === value);
}

export function parseIntro(value: unknown): StorefrontIntroSettings {
  if (value === undefined) return DEFAULT_INTRO;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("تنظیمات افکت ورود معتبر نیست.");
  }
  const intro = value as Record<string, unknown>;
  const legacyStyles: Record<string, IntroStyle> = {
    halo: "halo-zoom", orbit: "orbit-zoom",
    pulse: "pulse-zoom", reveal: "reveal-zoom",
  };
  const style = typeof intro.style === "string" ? legacyStyles[intro.style] ?? intro.style : intro.style;
  if (
    typeof intro.enabled !== "boolean" ||
    !isDecorationIndustry(intro.industry) ||
    !isIntroStyle(style) ||
    typeof intro.duration !== "number" ||
    !Number.isInteger(intro.duration) ||
    intro.duration < 2 || intro.duration > 8 ||
    typeof intro.sound !== "boolean"
  ) {
    throw new Error("تنظیمات افکت ورود معتبر نیست.");
  }
  return {
    enabled: intro.enabled,
    industry: intro.industry,
    style,
    duration: intro.duration,
    sound: intro.sound,
  };
}
