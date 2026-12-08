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
  { key: "galleryTitle", label: "عنوان بخش گالری" },
  { key: "galleryEmpty", label: "متن خالی‌بودن گالری" },
  { key: "bookingTitle", label: "عنوان بخش نوبت/رزرو" },
  { key: "bookingDescription", label: "توضیح بخش نوبت/رزرو" },
  { key: "qualityCta", label: "متن دکمهٔ سبد خرید" },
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

export const STOREFRONT_NAV_ITEMS = [
  "categories",
  "products",
  "articles",
  "reels",
  "wishlist",
  "customOrder",
  "contact",
  "cart",
] as const;

export type StorefrontNavItemId = (typeof STOREFRONT_NAV_ITEMS)[number];

export const STOREFRONT_NAV_ITEM_LABELS: Record<StorefrontNavItemId, string> = {
  categories: "دسته‌بندی‌ها",
  products: "محصولات",
  articles: "مقالات",
  reels: "ریلز",
  wishlist: "علاقه‌مندی‌ها",
  customOrder: "سفارش اختصاصی",
  contact: "تماس با ما",
  cart: "سبد خرید",
};

export const STOREFRONT_NAV_MOBILE_MENUS = ["auto", "always", "never"] as const;
export type StorefrontNavMobileMenu =
  (typeof STOREFRONT_NAV_MOBILE_MENUS)[number];

export const STOREFRONT_NAV_LABEL_MAX_LENGTH = 24;

/** یک آیتم منوی سایت؛ `label: null` یعنی برچسب پیش‌فرض همان آیتم. */
export type StorefrontNavItem = {
  id: StorefrontNavItemId;
  label: string | null;
  visible: boolean;
};

export type StorefrontNavConfig = {
  items: StorefrontNavItem[];
  mobileMenu: StorefrontNavMobileMenu;
};

export type StorefrontNavPatch = {
  mobileMenu?: StorefrontNavMobileMenu;
  items?: Array<{
    id: StorefrontNavItemId;
    label?: string | null;
    visible?: boolean;
  }>;
  order?: StorefrontNavItemId[];
};

const navItemIds = new Set<string>(STOREFRONT_NAV_ITEMS);

export const DEFAULT_STOREFRONT_NAV_ITEMS: StorefrontNavItem[] =
  STOREFRONT_NAV_ITEMS.map((id) => ({ id, label: null, visible: true }));

function readNavLabel(value: unknown, strict: boolean): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    if (strict) throw new Error("برچسب آیتم منو باید متن باشد.");
    return null;
  }
  const text = value.trim();
  if (!text) return null;
  if (
    text.length > STOREFRONT_NAV_LABEL_MAX_LENGTH ||
    /[<>\n\r]/.test(text)
  ) {
    if (strict) {
      throw new Error(
        `برچسب منو باید حداکثر ${STOREFRONT_NAV_LABEL_MAX_LENGTH} نویسه و بدون HTML باشد.`,
      );
    }
    return null;
  }
  return text;
}

/** منوی ذخیره‌شده را کامل و ایمن می‌کند؛ هرگز خطا نمی‌دهد و آیتمی را حذف نمی‌کند. */
export function parseStorefrontNav(value: unknown): StorefrontNavConfig {
  let parsed: unknown = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return {
        items: DEFAULT_STOREFRONT_NAV_ITEMS.map((item) => ({ ...item })),
        mobileMenu: "auto",
      };
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      items: DEFAULT_STOREFRONT_NAV_ITEMS.map((item) => ({ ...item })),
      mobileMenu: "auto",
    };
  }
  const data = parsed as Record<string, unknown>;
  const items: StorefrontNavItem[] = [];
  if (Array.isArray(data.items)) {
    for (const raw of data.items) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
      const entry = raw as Record<string, unknown>;
      if (typeof entry.id !== "string" || !navItemIds.has(entry.id)) continue;
      const id = entry.id as StorefrontNavItemId;
      if (items.some((item) => item.id === id)) continue;
      items.push({
        id,
        label: readNavLabel(entry.label, false),
        visible: entry.visible === undefined ? true : entry.visible !== false,
      });
    }
  }
  for (const id of STOREFRONT_NAV_ITEMS) {
    if (!items.some((item) => item.id === id)) {
      items.push({ id, label: null, visible: true });
    }
  }
  return {
    items,
    mobileMenu: pickLayoutValue(
      data.mobileMenu,
      STOREFRONT_NAV_MOBILE_MENUS,
      "auto",
    ),
  };
}

function assertStorefrontNavPatch(value: unknown): StorefrontNavPatch {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("تنظیم منو معتبر نیست.");
  }
  const data = value as Record<string, unknown>;
  for (const key of Object.keys(data)) {
    if (key !== "items" && key !== "order" && key !== "mobileMenu") {
      throw new Error(`فیلد غیرمجاز در منو: ${key}`);
    }
  }
  const patch: StorefrontNavPatch = {};
  if (data.mobileMenu !== undefined) {
    patch.mobileMenu = strictLayoutValue(
      data.mobileMenu,
      STOREFRONT_NAV_MOBILE_MENUS,
      "وضعیت منوی موبایل",
    );
  }
  if (data.items !== undefined) {
    if (!Array.isArray(data.items) || !data.items.length || data.items.length > 20) {
      throw new Error("فهرست آیتم‌های منو معتبر نیست.");
    }
    const items: NonNullable<StorefrontNavPatch["items"]> = [];
    for (const raw of data.items) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error("آیتم منو معتبر نیست.");
      }
      const entry = raw as Record<string, unknown>;
      for (const key of Object.keys(entry)) {
        if (key !== "id" && key !== "label" && key !== "visible") {
          throw new Error(`فیلد غیرمجاز در آیتم منو: ${key}`);
        }
      }
      if (typeof entry.id !== "string" || !navItemIds.has(entry.id)) {
        throw new Error(
          `آیتم منوی «${String(entry.id)}» وجود ندارد؛ مقادیر مجاز: ${STOREFRONT_NAV_ITEMS.join("، ")}.`,
        );
      }
      const id = entry.id as StorefrontNavItemId;
      if (items.some((item) => item.id === id)) {
        throw new Error(`آیتم منوی «${id}» تکراری است.`);
      }
      const item: NonNullable<StorefrontNavPatch["items"]>[number] = { id };
      if (entry.label !== undefined) {
        item.label = readNavLabel(entry.label, true);
      }
      if (entry.visible !== undefined) {
        if (typeof entry.visible !== "boolean") {
          throw new Error("وضعیت نمایش آیتم منو باید بله یا خیر باشد.");
        }
        item.visible = entry.visible;
      }
      items.push(item);
    }
    patch.items = items;
  }
  if (data.order !== undefined) {
    if (!Array.isArray(data.order) || !data.order.length) {
      throw new Error("ترتیب منو معتبر نیست.");
    }
    const order: StorefrontNavItemId[] = [];
    for (const raw of data.order) {
      if (typeof raw !== "string" || !navItemIds.has(raw)) {
        throw new Error(
          `آیتم «${String(raw)}» در ترتیب منو وجود ندارد؛ مقادیر مجاز: ${STOREFRONT_NAV_ITEMS.join("، ")}.`,
        );
      }
      if (order.includes(raw as StorefrontNavItemId)) {
        throw new Error(`آیتم «${raw}» در ترتیب منو تکراری است.`);
      }
      order.push(raw as StorefrontNavItemId);
    }
    patch.order = order;
  }
  if (!Object.keys(patch).length) {
    throw new Error("هیچ تنظیم منویی در پیش‌نویس نیست.");
  }
  return patch;
}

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
  nav: StorefrontNavConfig;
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
  nav: {
    items: DEFAULT_STOREFRONT_NAV_ITEMS.map((item) => ({ ...item })),
    mobileMenu: "auto",
  },
  sectionOrder: [...STOREFRONT_LAYOUT_SECTIONS],
  hiddenSections: [],
};

/** چیدمان پیش‌فرض با آرایه‌های مستقل تا مقدار پیش‌فرض هرگز تغییر نکند. */
function cloneDefaultLayout(): StorefrontLayout {
  return {
    ...DEFAULT_STOREFRONT_LAYOUT,
    nav: {
      items: DEFAULT_STOREFRONT_NAV_ITEMS.map((item) => ({ ...item })),
      mobileMenu: DEFAULT_STOREFRONT_LAYOUT.nav.mobileMenu,
    },
    sectionOrder: [...STOREFRONT_LAYOUT_SECTIONS],
    hiddenSections: [],
  };
}

const layoutSectionNames = new Set<string>(STOREFRONT_LAYOUT_SECTIONS);

const STOREFRONT_LAYOUT_KEYS = new Set<string>([
  "headerDensity",
  "headerSticky",
  "menuAlign",
  "mobileMenuStyle",
  "mobileMenuColumns",
  "heroAlign",
  "heroSize",
  "nav",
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
      return cloneDefaultLayout();
    }
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return cloneDefaultLayout();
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
    nav: parseStorefrontNav(data.nav),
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
export type StorefrontLayoutPatch = Partial<Omit<StorefrontLayout, "nav">> & {
  nav?: StorefrontNavPatch;
};

export function assertStorefrontLayoutPatch(
  value: unknown,
): StorefrontLayoutPatch {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("چیدمان پیشنهادی معتبر نیست.");
  }
  const data = value as Record<string, unknown>;
  for (const key of Object.keys(data)) {
    if (!STOREFRONT_LAYOUT_KEYS.has(key)) {
      throw new Error(`فیلد غیرمجاز در چیدمان: ${key}`);
    }
  }
  const patch: StorefrontLayoutPatch = {};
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
  if (data.nav !== undefined) {
    patch.nav = assertStorefrontNavPatch(data.nav);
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

/**
 * اعمال امن یک پیش‌نویس چیدمان روی چیدمان فعلی.
 * آیتم‌هایی که در پیش‌نویس نیامده‌اند دست‌نخورده می‌مانند.
 */
export function mergeStorefrontLayout(
  current: unknown,
  patch: StorefrontLayoutPatch,
): StorefrontLayout {
  const base = parseStorefrontLayout(current);
  const { nav, ...rest } = patch;
  const next: StorefrontLayout = {
    ...base,
    ...rest,
    nav: {
      items: base.nav.items.map((item) => ({ ...item })),
      mobileMenu: base.nav.mobileMenu,
    },
    sectionOrder: [...base.sectionOrder],
    hiddenSections: [...base.hiddenSections],
  };
  if (!nav) return next;
  if (nav.mobileMenu) {
    next.nav.mobileMenu = nav.mobileMenu;
  }
  for (const entry of nav.items ?? []) {
    const target = next.nav.items.find((item) => item.id === entry.id);
    if (!target) continue;
    if (entry.label !== undefined) target.label = entry.label;
    if (entry.visible !== undefined) target.visible = entry.visible;
  }
  if (nav.order?.length) {
    const ordered = nav.order
      .map((id) => next.nav.items.find((item) => item.id === id))
      .filter((item): item is StorefrontNavItem => Boolean(item));
    for (const item of next.nav.items) {
      if (!ordered.includes(item)) ordered.push(item);
    }
    next.nav.items = ordered;
  }
  return next;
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
  layout: cloneDefaultLayout(),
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
