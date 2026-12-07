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

export const STOREFRONT_LAYOUT_SECTIONS = [
  "hero",
  "trust",
  "goldPrices",
  "products",
  "gallery",
  "booking",
  "quality",
] as const;

export type StorefrontLayoutSection =
  (typeof STOREFRONT_LAYOUT_SECTIONS)[number];

export const STOREFRONT_LAYOUT_SECTION_LABELS: Record<
  StorefrontLayoutSection,
  string
> = {
  hero: "بخش معرفی (هیرو)",
  trust: "نوار مزیت‌های فروشگاه",
  goldPrices: "نمودار و ماشین‌حساب قیمت طلا",
  products: "بخش محصولات",
  gallery: "گالری تصاویر",
  booking: "فرم رزرو و نوبت",
  quality: "نوار کیفیت و سبد خرید",
};

export const STOREFRONT_HEADER_DENSITIES = ["comfortable", "compact"] as const;
export const STOREFRONT_MENU_ALIGNMENTS = ["start", "center", "end"] as const;
export const STOREFRONT_MOBILE_MENU_STYLES = ["grid", "list"] as const;
export const STOREFRONT_HERO_ALIGNMENTS = ["start", "center", "end"] as const;
export const STOREFRONT_HERO_SIZES = ["sm", "md", "lg"] as const;

export type StorefrontHeaderDensity =
  (typeof STOREFRONT_HEADER_DENSITIES)[number];
export type StorefrontMenuAlign = (typeof STOREFRONT_MENU_ALIGNMENTS)[number];
export type StorefrontMobileMenuStyle =
  (typeof STOREFRONT_MOBILE_MENU_STYLES)[number];
export type StorefrontHeroAlign = (typeof STOREFRONT_HERO_ALIGNMENTS)[number];
export type StorefrontHeroSize = (typeof STOREFRONT_HERO_SIZES)[number];

/**
 * ساختار ظاهری ویترین فروشگاه.
 * این مدل فقط چیدمان را توصیف می‌کند و هیچ کد، HTML یا CSS سفارشی نمی‌پذیرد؛
 * بنابراین دستیار هوش مصنوعی می‌تواند ساختار صفحه را تغییر دهد بدون آنکه
 * بخش‌های دیگر یا امنیت سایت به هم بریزد.
 */
export type StorefrontLayout = {
  headerDensity: StorefrontHeaderDensity;
  headerSticky: boolean;
  menuAlign: StorefrontMenuAlign;
  mobileMenuStyle: StorefrontMobileMenuStyle;
  mobileMenuColumns: 1 | 2;
  heroAlign: StorefrontHeroAlign;
  heroSize: StorefrontHeroSize;
  sectionOrder: StorefrontLayoutSection[];
  hiddenSections: StorefrontLayoutSection[];
};

export const DEFAULT_STOREFRONT_LAYOUT: StorefrontLayout = {
  headerDensity: "comfortable",
  headerSticky: true,
  menuAlign: "end",
  mobileMenuStyle: "grid",
  mobileMenuColumns: 2,
  heroAlign: "start",
  heroSize: "md",
  sectionOrder: [...STOREFRONT_LAYOUT_SECTIONS],
  hiddenSections: [],
};

const layoutSectionNames = new Set<string>(STOREFRONT_LAYOUT_SECTIONS);

const STOREFRONT_LAYOUT_KEYS = new Set<string>([
  "headerDensity",
  "headerSticky",
  "menuAlign",
  "mobileMenuStyle",
  "mobileMenuColumns",
  "heroAlign",
  "heroSize",
  "sectionOrder",
  "hiddenSections",
]);

function pickLayoutValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function readSectionList(
  value: unknown,
  options: { strict: boolean; label: string; dedupe?: boolean },
): StorefrontLayoutSection[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    if (options.strict) {
      throw new Error(`فهرست ${options.label} معتبر نیست.`);
    }
    return [];
  }
  const result: StorefrontLayoutSection[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !layoutSectionNames.has(item)) {
      if (options.strict) {
        throw new Error(
          `بخش «${String(item)}» در ${options.label} وجود ندارد؛ مقادیر مجاز: ${STOREFRONT_LAYOUT_SECTIONS.join("، ")}.`,
        );
      }
      continue;
    }
    const section = item as StorefrontLayoutSection;
    if (result.includes(section)) {
      if (options.strict && !options.dedupe) {
        throw new Error(`بخش «${section}» در ${options.label} تکراری است.`);
      }
      continue;
    }
    result.push(section);
  }
  return result;
}

/** چیدمان ذخیره‌شده را به یک ساختار کامل و ایمن تبدیل می‌کند؛ هرگز خطا نمی‌دهد. */
export function parseStorefrontLayout(value: unknown): StorefrontLayout {
  let parsed: unknown = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return { ...DEFAULT_STOREFRONT_LAYOUT, sectionOrder: [...STOREFRONT_LAYOUT_SECTIONS] };
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ...DEFAULT_STOREFRONT_LAYOUT, sectionOrder: [...STOREFRONT_LAYOUT_SECTIONS] };
  }
  const data = parsed as Record<string, unknown>;
  const order = readSectionList(data.sectionOrder, {
    strict: false,
    label: "ترتیب بخش‌ها",
    dedupe: true,
  });
  for (const section of STOREFRONT_LAYOUT_SECTIONS) {
    if (!order.includes(section)) order.push(section);
  }
  const hiddenSections = readSectionList(data.hiddenSections, {
    strict: false,
    label: "بخش‌های پنهان",
    dedupe: true,
  });
  return {
    headerDensity: pickLayoutValue(
      data.headerDensity,
      STOREFRONT_HEADER_DENSITIES,
      DEFAULT_STOREFRONT_LAYOUT.headerDensity,
    ),
    headerSticky:
      typeof data.headerSticky === "boolean"
        ? data.headerSticky
        : DEFAULT_STOREFRONT_LAYOUT.headerSticky,
    menuAlign: pickLayoutValue(
      data.menuAlign,
      STOREFRONT_MENU_ALIGNMENTS,
      DEFAULT_STOREFRONT_LAYOUT.menuAlign,
    ),
    mobileMenuStyle: pickLayoutValue(
      data.mobileMenuStyle,
      STOREFRONT_MOBILE_MENU_STYLES,
      DEFAULT_STOREFRONT_LAYOUT.mobileMenuStyle,
    ),
    mobileMenuColumns:
      data.mobileMenuColumns === 1 || data.mobileMenuColumns === 2
        ? data.mobileMenuColumns
        : DEFAULT_STOREFRONT_LAYOUT.mobileMenuColumns,
    heroAlign: pickLayoutValue(
      data.heroAlign,
      STOREFRONT_HERO_ALIGNMENTS,
      DEFAULT_STOREFRONT_LAYOUT.heroAlign,
    ),
    heroSize: pickLayoutValue(
      data.heroSize,
      STOREFRONT_HERO_SIZES,
      DEFAULT_STOREFRONT_LAYOUT.heroSize,
    ),
    sectionOrder: order,
    hiddenSections,
  };
}

function strictLayoutValue<T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
): T {
  if (typeof value === "string" && (allowed as readonly string[]).includes(value)) {
    return value as T;
  }
  throw new Error(
    `مقدار ${label} معتبر نیست؛ مقادیر مجاز: ${allowed.join("، ")}.`,
  );
}

/**
 * اعتبارسنجی سخت‌گیرانهٔ پیشنهاد چیدمان (مثلاً از دستیار AI).
 * هر کلید یا مقدار ناشناخته با پیام فارسی رد می‌شود.
 */
export function assertStorefrontLayoutPatch(
  value: unknown,
): Partial<StorefrontLayout> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("چیدمان پیشنهادی معتبر نیست.");
  }
  const data = value as Record<string, unknown>;
  for (const key of Object.keys(data)) {
    if (!STOREFRONT_LAYOUT_KEYS.has(key)) {
      throw new Error(`فیلد غیرمجاز در چیدمان: ${key}`);
    }
  }
  const patch: Partial<StorefrontLayout> = {};
  if (data.headerDensity !== undefined) {
    patch.headerDensity = strictLayoutValue(
      data.headerDensity,
      STOREFRONT_HEADER_DENSITIES,
      "تراکم هدر",
    );
  }
  if (data.headerSticky !== undefined) {
    if (typeof data.headerSticky !== "boolean") {
      throw new Error("مقدار چسبندگی هدر باید بله یا خیر باشد.");
    }
    patch.headerSticky = data.headerSticky;
  }
  if (data.menuAlign !== undefined) {
    patch.menuAlign = strictLayoutValue(
      data.menuAlign,
      STOREFRONT_MENU_ALIGNMENTS,
      "تراز منو",
    );
  }
  if (data.mobileMenuStyle !== undefined) {
    patch.mobileMenuStyle = strictLayoutValue(
      data.mobileMenuStyle,
      STOREFRONT_MOBILE_MENU_STYLES,
      "سبک منوی موبایل",
    );
  }
  if (data.mobileMenuColumns !== undefined) {
    if (data.mobileMenuColumns !== 1 && data.mobileMenuColumns !== 2) {
      throw new Error("تعداد ستون‌های منوی موبایل باید ۱ یا ۲ باشد.");
    }
    patch.mobileMenuColumns = data.mobileMenuColumns;
  }
  if (data.heroAlign !== undefined) {
    patch.heroAlign = strictLayoutValue(
      data.heroAlign,
      STOREFRONT_HERO_ALIGNMENTS,
      "تراز متن هیرو",
    );
  }
  if (data.heroSize !== undefined) {
    patch.heroSize = strictLayoutValue(
      data.heroSize,
      STOREFRONT_HERO_SIZES,
      "اندازهٔ متن هیرو",
    );
  }
  if (data.sectionOrder !== undefined) {
    const order = readSectionList(data.sectionOrder, {
      strict: true,
      label: "ترتیب بخش‌ها",
    });
    if (!order.length) {
      throw new Error("ترتیب بخش‌ها نمی‌تواند خالی باشد.");
    }
    patch.sectionOrder = order;
  }
  if (data.hiddenSections !== undefined) {
    patch.hiddenSections = readSectionList(data.hiddenSections, {
      strict: true,
      label: "بخش‌های پنهان",
      dedupe: true,
    });
  }
  if (!Object.keys(patch).length) {
    throw new Error("هیچ تنظیم چیدمانی در پیش‌نویس نیست.");
  }
  return patch;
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
  layout: StorefrontLayout;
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
  layout: {
    ...DEFAULT_STOREFRONT_LAYOUT,
    sectionOrder: [...STOREFRONT_LAYOUT_SECTIONS],
    hiddenSections: [],
  },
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
    layout: parseStorefrontLayout(settings.layout),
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
    layout: settings.layout,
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
