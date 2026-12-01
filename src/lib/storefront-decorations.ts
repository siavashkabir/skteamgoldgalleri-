export const DECORATION_INDUSTRIES = [
  { id: "general", label: "عمومی" },
  { id: "gold", label: "طلا و جواهر" },
  { id: "medical", label: "پزشکی و سلامت" },
  { id: "industrial", label: "صنعت" },
  { id: "automotive", label: "خودرو و قطعات" },
  { id: "tourism", label: "گردشگری و اقامت" },
] as const;

export type DecorationIndustry = (typeof DECORATION_INDUSTRIES)[number]["id"];
export type StorefrontDecoration = { industry: DecorationIndustry; variant: number };

export const DECORATION_VARIANTS = [
  "گوشه‌های پراکنده",
  "حاشیه عمودی",
  "قطر متقابل",
  "قاب چهارگوشه",
  "شناور آرام",
  "ردیف افقی",
  "تمرکز گوشه",
  "موج مورب",
  "کناره‌های متقارن",
  "حرکت تناوبی",
] as const;

export function isDecorationIndustry(value: unknown): value is DecorationIndustry {
  return typeof value === "string" &&
    DECORATION_INDUSTRIES.some((industry) => industry.id === value);
}

export function isStorefrontDecoration(value: unknown): value is StorefrontDecoration {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return isDecorationIndustry(record.industry) &&
    typeof record.variant === "number" &&
    Number.isInteger(record.variant) &&
    record.variant >= 1 && record.variant <= DECORATION_VARIANTS.length;
}
