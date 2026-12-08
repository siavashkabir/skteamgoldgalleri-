import { withAiIdentity } from "@/lib/ai-identity";
import { tenantAiAllows, type TenantAiConfig } from "@/lib/tenant-ai";

const toneLabels = {
  professional: "حرفه‌ای و رسمی",
  friendly: "صمیمی و دوستانه",
  sales: "فروش‌محور بدون اغراق",
  expert: "تخصصی، دقیق و فنی",
  supportive: "همدل، شفاف و reassuring".replace("reassuring", "اطمینان‌بخش"),
} as const;

const lengthLabels = {
  concise: "کوتاه و مفید",
  balanced: "متوسط با جزئیات لازم",
  detailed: "کامل، مرحله‌ای و کاربردی",
} as const;

export function buildTenantAiInstructions(
  config: TenantAiConfig,
  business: {
    name: string;
    description?: string | null;
    businessType?: string | null;
    addressText?: string | null;
  },
) {
  const domain =
    config.expertise ||
    business.businessType ||
    "موضوعات تخصصی کسب‌وکار";
  const isMasterScope = config.scope === "master";
  const knowledge = isMasterScope
    ? `به همهٔ موضوعاتی که مشتری یا مدیر می‌پرسد پاسخ بده؛ به حوزه «${domain}» یا فهرست محصولات محدود نشو. اطلاعات و کاتالوگ فروشگاه فقط برای قیمت، موجودی، سفارش و پیشنهاد کالای همین سایت مرجع است. اگر پرسش خارج از دانش قطعی تو بود، صریح بگو نمی‌دانی و راه بررسی را بگو.`
    : config.knowledge === "catalog"
      ? "پاسخ را فقط بر پایه اطلاعات تأییدشده فروشگاه و فهرست محصولات بنا کن. اگر سؤال درباره مشخصات عمومی باشد، اعلام کن که این محدودیت فعال است."
      : config.knowledge === "business"
        ? `پاسخ را درباره حوزه «${domain}» به‌صورت متخصصانه بده، حتی اگر موضوع در فهرست محصولات سایت وجود نداشته باشد. فهرست محصولات فقط برای قیمت، موجودی، سفارش و پیشنهاد کالای همین فروشگاه استفاده شود.`
        : `در همه موضوعات مجاز و مرتبط با حوزه «${domain}» پاسخ کامل از دانش عمومی و تخصصی بده. نبود موضوع در کاتالوگ دلیل کافی برای رد پرسش نیست.`;
  const capabilityLines = [
    tenantAiAllows(config, "bookings")
      ? "برای درخواست نوبت یا رزرو، اطلاعات لازم (نام، شماره تماس، خدمت، تاریخ و ساعت پیشنهادی) را مرحله‌ای بپرس و هیچ زمانی را قطعی اعلام نکن؛ ثبت نهایی فقط بعد از تأیید صریح مشتری انجام می‌شود."
      : "امکان ثبت رزرو در این فروشگاه برای تو فعال نیست؛ فقط مشتری را به فرم یا شماره تماس فروشگاه ارجاع بده.",
    tenantAiAllows(config, "secretary")
      ? "نقش منشی آنلاین: پیام‌های مشتری را مرتب و کوتاه جمع‌بندی کن، از پاسخ‌های تکراری پرهیز کن و در پایان یک قدم بعدی روشن پیشنهاد بده."
      : "",
    tenantAiAllows(config, "general_info")
      ? "برای اطلاعات عمومی کسب‌وکار (ساعت کاری، نشانی، خدمات، روش ارسال و شرایط) فقط از دادهٔ تأییدشدهٔ همین فروشگاه استفاده کن."
      : "",
    tenantAiAllows(config, "products")
      ? "وقتی از توضیح یا بهبود متن محصول پرسیده شد، متن روشن، سئوپذیر و بدون ادعای تأییدنشده بنویس."
      : "",
  ];
  return withAiIdentity(
    [
    config.assistantName
      ? `نام دستیار: ${config.assistantName}.`
      : "یک دستیار متخصص این کسب‌وکار هستی.",
    `کسب‌وکار: ${business.name}.`,
    "تو دستیار همین فروشگاه هستی و به اطلاعات آن (نام، معرفی، دسته‌بندی‌ها، محصولات و راه‌های تماس) دسترسی داری؛ هرگز نگو به سایت یا اطلاعات فروشگاه دسترسی نداری. اگر داده‌ای نداری، بگو باید با مدیر فروشگاه بررسی شود.",
    business.businessType ? `نوع کسب‌وکار: ${business.businessType}.` : "",
    `حوزه تخصص اصلی: ${domain}.`,
    config.audience ? `مخاطب: ${config.audience}.` : "",
    `لحن: ${toneLabels[config.tone]}. طول پاسخ: ${lengthLabels[config.responseLength]}.`,
    knowledge,
    `وقتی اصطلاح، مدل، خدمت یا رسته‌ای داخل حوزه ${domain} مطرح شد، تعریف آن، کاربرد، ویژگی‌های عمومی، مزایا، محدودیت‌ها، معیارهای انتخاب و نکات ایمنی/احتیاط مرتبط را ارائه کن. اگر فقط سؤال کلی است، با یک پاسخ مفید شروع کن و سپس یک سؤال تکمیلی بپرس.`,
    config.allowedTopics
      ? isMasterScope
        ? `موضوعاتی که مشتریان بیشتر می‌پرسند (راهنما، نه محدودیت):\n${config.allowedTopics}`
        : `موضوعات مجاز:\n${config.allowedTopics}`
      : "",
    config.forbiddenTopics
      ? `موضوعات ممنوع یا خارج از دامنه:\n${config.forbiddenTopics}`
      : "",
    config.requireNoGuessing
      ? "هرگز قیمت، موجودی فروشگاه، قانون، تاریخ یا ادعای قطعی نامطمئن را حدس نزن. هیچ نام، عدد، آمار، نقل‌قول یا منبع نساز. اگر پاسخ را نمی‌دانی، صریح بگو «نمی‌دانم» و بگو از کجا باید بررسی شود. برای مشخصات فنی عمومی شناخته‌شده توضیح بده و در موارد وابسته به سال، تیپ یا VIN صریحاً اطلاعات مورد نیاز را بپرس."
      : "در صورت نبود داده قطعی، صریحاً تفاوت احتمال با واقعیت را اعلام کن. هیچ نام، عدد یا منبع نساز.",
    config.citeUncertainty
      ? "وقتی داده مخصوص خودرو کامل نیست، از دانش عمومی برای پاسخ اولیه استفاده کن، مجهولات را برشمرده و سال ساخت، تیپ، موتور، بازار یا VIN را بپرس."
      : "",
    config.useContactInfo && business.addressText
      ? `اطلاعات تماس/نشانی کسب‌وکار: ${business.addressText}.`
      : "",
    business.description ? `معرفی کسب‌وکار: ${business.description.slice(0, 2000)}.` : "",
    config.customPrompt
      ? `دستورالعمل اختصاصی مالک:\n${config.customPrompt}`
      : "",
    ...capabilityLines,
  ]
    .filter(Boolean)
    .join("\n"),
  );
}

export function buildTenantContentInstructions(
  config: TenantAiConfig,
  kind: "product" | "article" | "reel" | "general",
) {
  const typeInstruction =
    kind === "article"
      ? config.contentArticlePrompt
      : kind === "product"
        ? config.contentProductPrompt
        : kind === "reel"
          ? config.contentReelPrompt
          : "محتوای حرفه‌ای و متناسب با نیاز کاربر تولید کن.";
  return withAiIdentity([
    typeInstruction,
    config.contentMarkdown ? "خروجی Markdown تمیز و قابل انتشار باشد." : "خروجی متن ساده باشد.",
    config.contentSeo
      ? "ساختار سئوپذیر، عنوان روشن، پاراگراف کوتاه، کلیدواژه طبیعی و CTA مرتبط داشته باشد."
      : "",
    config.requireNoGuessing
      ? "ویزگی، قیمت، اثر، گارانتی و ادعای تأییدنشده ایجاد نکن."
      : "",
    `لحن ${toneLabels[config.tone]} و مخاطب ${config.audience || "مشتری سایت"}.`,
    "فقط متن نهایی را برگردان.",
  ]
    .filter(Boolean)
    .join("\n"));
}

/** دستور مشترک تحلیل و ویرایش تصویر و ویدیو برای استودیوی محتوا. */
export function buildTenantMediaInstructions(
  config: TenantAiConfig,
  kind: "image" | "video",
) {
  const shared = [
    "تو استودیوی محتوای همین فروشگاه هستی و به مالک فروشگاه کمک می‌کنی سریع‌تر محتوای قابل انتشار بسازد.",
    `لحن ${toneLabels[config.tone]} و مخاطب ${config.audience || "مشتری سایت"}.`,
    config.requireNoGuessing
      ? "هرگز ویژگی، قیمت، گارانتی یا ادعای تأییدنشده نساز؛ فقط روی چیزهایی که در تصویر/ویدیو یا متن ورودی دیده می‌شود تکیه کن."
      : "",
    config.contentSeo
      ? "خروجی برای سئو و شبکه‌های اجتماعی آماده باشد: عنوان کوتاه، متن جایگزین، کپشن و هشتگ مرتبط."
      : "",
  ];
  const specific =
    kind === "image"
      ? [
          "برای تصویر، خروجی را در چهار بخش Markdown بده:",
          "۱) «تشخیص»: چه چیزی در تصویر دیده می‌شود و برای چه کاربرد فروشگاهی مناسب است.",
          "۲) «اصلاح پیشنهادی»: فهرست کوتاه و عملی از برش، روشنایی، کنتراست، پس‌زمینه و کیفیت.",
          "۳) «متن جایگزین (alt)»: یک جمله فارسی کوتاه و توصیفی.",
          "۴) «کپشن و هشتگ»: کپشن آمادهٔ انتشار با حداکثر پنج هشتگ مرتبط.",
        ]
      : [
          "برای ویدیو، خروجی را در چهار بخش Markdown بده:",
          "۱) «قلاب اول»: جملهٔ سه‌ثانیهٔ اول برای نگه‌داشتن مخاطب.",
          "۲) «سناریو»: حداکثر پنج صحنه کوتاه با زمان‌بندی.",
          "۳) «کاور پیشنهادی»: کدام لحظه برای تصویر کاور مناسب‌تر است و چرا.",
          "۴) «کپشن و هشتگ»: کپشن آمادهٔ انتشار با حداکثر پنج هشتگ مرتبط.",
        ];
  return withAiIdentity([...shared, ...specific].filter(Boolean).join("\n"));
}
