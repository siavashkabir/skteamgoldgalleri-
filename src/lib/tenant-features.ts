export type BusinessKind =
  | "gold"
  | "auto_parts"
  | "service"
  | "food"
  | "real_estate"
  | "product"
  | "general";

export type BusinessFeatures = {
  weight: boolean;
  dimensions: boolean;
  inventory: boolean;
  booking: boolean;
  ecommerce: boolean;
  articles: boolean;
  gallery: boolean;
  reviews: boolean;
  contact: boolean;
  condition: boolean;
  laborPercentage: boolean;
};

export type BusinessTypeDefinition = {
  code: string;
  label: string;
};

export const BUSINESS_TYPES: readonly BusinessTypeDefinition[] = [
  { code: "gold", label: "طلا و جواهر" },
  { code: "jewelry", label: "فروشگاه زیورآلات" },
  { code: "clothing", label: "فروشگاه پوشاک" },
  { code: "shoes", label: "فروشگاه کفش و کیف" },
  { code: "cosmetics", label: "فروشگاه لوازم آرایشی" },
  { code: "supermarket", label: "سوپرمارکت" },
  { code: "grocery", label: "بقالی و فروش مواد غذایی" },
  { code: "dairy", label: "لبنیات و مواد پروتئینی" },
  { code: "bakery", label: "نانوایی و شیرینی‌پزی" },
  { code: "confectionery", label: "شکلات و شیرینی فروشی" },
  { code: "cafe_restaurant", label: "کافه، رستوران و فست‌فود" },
  { code: "fast_food", label: "فست‌فود و فودکورت" },
  { code: "electronics", label: "فروشگاه لوازم خانگی و الکترونیک" },
  { code: "mobile", label: "فروشگاه موبایل و تبلت" },
  { code: "computer", label: "فروشگاه کامپیوتر و سخت‌افزار" },
  { code: "furniture", label: "فروشگاه مبلمان و دکوراسیون" },
  { code: "building_material", label: "فروش مصالح و ساختمانی" },
  { code: "pharmacy", label: "داروخانه" },
  { code: "automotive_parts", label: "فروش قطعات و لوازم خودرو" },
  { code: "auto_repair", label: "تعمیرات خودرو" },
  { code: "auto_electrical", label: "سیم‌پیچی دینام و الکتروموتور" },
  { code: "car_wash", label: "کارواش و دیتیلینگ خودرو" },
  { code: "tire_service", label: "تایر و آپاراتی" },
  { code: "battery_service", label: "باطری و برق خودرو" },
  { code: "motorcycle", label: "موتورسیکلت و تعویض روغن" },
  { code: "real_estate", label: "املاک و مستغلات" },
  { code: "architecture", label: "دفتر معماری" },
  { code: "construction", label: "پیمانکاری و خدمات ساختمانی" },
  { code: "moving", label: "اسباب‌کشی و حمل و نقل" },
  { code: "travel_agency", label: "آژانس مسافرتی" },
  { code: "hotel", label: "هتل و اقامتگاه" },
  { code: "tour_operator", label: "تورگردانی" },
  { code: "clinic", label: "کلینیک و پزشک" },
  { code: "dental", label: "دندانپزشکی" },
  { code: "ophthalmology", label: "چشم‌پزشکی و اپتیک" },
  { code: "psychology", label: "مرکز مشاوره و روانشناسی" },
  { code: "physiotherapy", label: "فیزیوتراپی و توان‌بخشی" },
  { code: "veterinary", label: "دامپزشکی" },
  { code: "beauty_salon", label: "آرایشگاه و سالن زیبایی" },
  { code: "barbershop", label: "آرایشگاه مردانه" },
  { code: "spa", label: "اسپا و ماساژ" },
  { code: "fitness", label: "باشگاه ورزشی" },
  { code: "school", label: "آموزشگاه و مدرسه" },
  { code: "language", label: "آموزش زبان" },
  { code: "accounting", label: "موسسه حسابداری" },
  { code: "law", label: "دفتر وکالت" },
  { code: "engineering", label: "دفتر مهندسی" },
  { code: "printing", label: "خدمات چاپ و پرینت" },
  { code: "photography", label: "آتلیه و عکاسی" },
  { code: "advertising", label: "تبلیغات و مارکتینگ" },
  { code: "laundry", label: "خشکشویی و لباس‌شویی" },
  { code: "tailoring", label: "خیاطی و مزون" },
  { code: "flower", label: "گل‌فروشی" },
  { code: "pet", label: "پت‌شاپ و فروش حیوانات" },
  { code: "general", label: "فروشگاه عمومی / سایر" },
  { code: "tattoo", label: "تاتو و پیرسینگ" },
  { code: "locksmith", label: "کلیدسازی و خدمات قفل" },
  { code: "pest_control", label: "سم‌پاشی و کنترل آفات" },
  { code: "event_planning", label: "برگزاری و مدیریت مراسم" },
  { code: "catering", label: "کترینگ و پذیرایی" },
  { code: "bridal", label: "مزون عروس و لباس مراسم" },
  { code: "carpet_cleaning", label: "قالیشویی و مبل‌شویی" },
  { code: "toy_store", label: "فروشگاه اسباب‌بازی" },
  { code: "sports_store", label: "فروشگاه لوازم ورزشی" },
  { code: "music_school", label: "آموزشگاه موسیقی" },
] as const;

/** Auto-parts attributes are stored inside the product's specifications JSON. */
export const AUTO_PART_SPEC_KEYS = {
  brand: "برند",
  car_model: "مدل خودرو",
  car_year: "سال ساخت",
} as const;

const BUSINESS_TYPE_LABELS: Record<string, string> =
  Object.fromEntries(BUSINESS_TYPES.map(({ code, label }) => [code, label]));

/** Known codes become Persian labels; any other (legacy free) text is shown as is. */
export function businessTypeLabel(value: string | null | undefined): string {
  const text = (value ?? "").trim();
  if (!text) return "";
  return Object.prototype.hasOwnProperty.call(BUSINESS_TYPE_LABELS, text)
    ? BUSINESS_TYPE_LABELS[text]
    : text;
}

export function parseEnabledModules(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((m): m is string => typeof m === "string");
  }
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((m): m is string => typeof m === "string")
      : [];
  } catch {
    return [];
  }
}

export function hasModule(
  modules: readonly string[] | null | undefined,
  name: string,
): boolean {
  return Array.isArray(modules) && modules.includes(name);
}

export function resolveBusinessKind(
  businessType: string | null | undefined,
  enabledModules: readonly string[] | null | undefined,
): BusinessKind {
  const text = (businessType ?? "").trim().toLowerCase();
  if (
    text.includes("auto") ||
    text.includes("خودرو") ||
    text.includes("یدک") ||
    text.includes("motorcycle")
  ) {
    return "auto_parts";
  }
  if (
    text.includes("gold") ||
    text.includes("طلا") ||
    text.includes("جواهر") ||
    text.includes("زیور")
  ) {
    return "gold";
  }
  if (
    text.includes("cafe") ||
    text.includes("restaurant") ||
    text.includes("fast_food") ||
    text.includes("رستوران") ||
    text.includes("کافه") ||
    text.includes("فست")
  ) {
    return "food";
  }
  if (
    text.includes("real_estate") ||
    text.includes("املاک") ||
    text.includes("ملک")
  ) {
    return "real_estate";
  }
  if (
    text.includes("clinic") ||
    text.includes("psychology") ||
    text.includes("beauty") ||
    text.includes("repair") ||
    text.includes("printing") ||
    text.includes("روان") ||
    text.includes("مشاوره") ||
    text.includes("تعمیر") ||
    text.includes("چاپ") ||
    text.includes("آرایش")
  ) {
    return "service";
  }
  if (text && text !== "general") return "product";
  return hasModule(enabledModules, "gold_features") ? "gold" : "general";
}

const SERVICE_TYPES = new Set([
  "clinic", "dental", "ophthalmology", "psychology", "physiotherapy",
  "veterinary", "beauty_salon", "barbershop", "spa", "fitness",
  "school", "language", "accounting", "law", "architecture",
  "engineering", "printing", "photography", "advertising", "laundry",
  "tailoring", "travel_agency", "hotel", "tour_operator", "moving",
  "construction", "car_wash", "tire_service", "battery_service",
  "auto_repair", "auto_electrical", "car_wash",
]);

const PRODUCT_TYPES = new Set([
  "gold", "jewelry", "clothing", "shoes", "cosmetics", "supermarket",
  "grocery", "dairy", "bakery", "confectionery", "electronics", "mobile",
  "computer", "furniture", "building_material", "pharmacy",
  "automotive_parts", "motorcycle", "flower", "pet",
]);

export function getBusinessFeatures(
  businessType: string | null | undefined,
  enabledModules: readonly string[] | null | undefined = [],
): BusinessFeatures {
  const code = (businessType ?? "").trim().toLowerCase();
  const kind = resolveBusinessKind(code, enabledModules);
  const isService = SERVICE_TYPES.has(code) || kind === "service";
  const isProduct = PRODUCT_TYPES.has(code) || kind === "product" || kind === "gold";
  const booking = [
    "clinic", "dental", "ophthalmology", "psychology", "physiotherapy",
    "beauty_salon", "barbershop", "spa", "fitness", "photography",
    "veterinary", "hotel", "travel_agency", "tour_operator",
  ].includes(code);

  return {
    weight:
      code === "gold" ||
      code === "jewelry" ||
      code === "electronics" ||
      code === "appliances" ||
      code === "supermarket" ||
      code === "grocery" ||
      code === "dairy" ||
      code === "bakery" ||
      code === "confectionery" ||
      code === "building_material",
    dimensions: isProduct && ["furniture", "electronics", "mobile", "computer", "building_material"].includes(code),
    inventory: isProduct,
    booking: booking || hasModule(enabledModules, "booking"),
    ecommerce:
      isProduct ||
      code === "cafe_restaurant" ||
      code === "fast_food" ||
      code === "bakery" ||
      code === "confectionery",
    articles: true,
    gallery: true,
    reviews: hasModule(enabledModules, "reviews"),
    contact: true,
    condition: kind === "gold" || code === "automotive_parts" || code === "electronics",
    laborPercentage: code === "gold",
  };
}

export type AdminMenuPreset = {
  products: string;
  categories: string;
  orders: string;
  bookings: string;
  customers: string;
};

export function getAdminMenuPreset(
  businessType: string | null | undefined,
): AdminMenuPreset {
  const code = (businessType ?? "").trim().toLowerCase();
  if (/restaurant|cafe|fast_food|رستوران|کافه|فست/.test(code)) {
    return { products: "مدیریت منو", categories: "دسته‌های منو", orders: "سفارش‌های میز", bookings: "رزرو میز", customers: "مشتریان" };
  }
  if (/repair|auto_electrical|battery|tire|جلو.?بندی|گیربکس|باطری|تعمیر/.test(code)) {
    return { products: "قطعات مصرفی", categories: "دسته قطعات", orders: "درخواست‌های تعمیر", bookings: "نوبت تعمیرگاه", customers: "مشتریان" };
  }
  if (/psychology|clinic|dental|physio|روان|مشاوره|پزشک|درمان/.test(code)) {
    return { products: "مدیریت خدمات و جلسات", categories: "دسته خدمات", orders: "فیش‌های پرداختی", bookings: "برنامه رزرو", customers: "بیماران و مراجعه‌کنندگان" };
  }
  if (/real_estate|املاک|ملک/.test(code)) {
    return { products: "مدیریت املاک", categories: "منطقه‌ها و نوع ملک", orders: "درخواست‌های بازدید", bookings: "برنامه بازدید", customers: "مشتریان و مالکان" };
  }
  if (/printing|چاپ|پرینت/.test(code)) {
    return { products: "مدیریت سفارش‌های چاپ", categories: "نوع چاپ", orders: "سفارش‌های چاپ", bookings: "نوبت تحویل", customers: "مشتریان" };
  }
  return { products: "مدیریت محصولات", categories: "مدیریت دسته‌بندی‌ها", orders: "سفارش‌ها", bookings: "درخواست‌های رزرو", customers: "مشتریان" };
}

type TenantLike = {
  business_type?: string | null;
  enabled_modules?: readonly string[] | null;
};

/** Gold price ticker, chart and calculator. */
export function showGoldFeatures(tenant: TenantLike | null | undefined): boolean {
  return hasModule(tenant?.enabled_modules, "gold_features");
}

/** Gold-only decoration such as the large diamond icon. */
export function isGoldShop(tenant: TenantLike | null | undefined): boolean {
  return (
    resolveBusinessKind(tenant?.business_type, tenant?.enabled_modules) === "gold"
  );
}
