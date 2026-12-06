import type { TenantAiConfig } from "@/lib/tenant-ai";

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
  const knowledge =
    config.knowledge === "catalog"
      ? "پاسخ را فقط بر پایه اطلاعات تأییدشده فروشگاه و فهرست محصولات بنا کن. اگر سؤال درباره مشخصات عمومی باشد، اعلام کن که این محدودیت فعال است."
      : config.knowledge === "business"
        ? `پاسخ را درباره حوزه «${domain}» به‌صورت متخصصانه بده، حتی اگر موضوع در فهرست محصولات سایت وجود نداشته باشد. فهرست محصولات فقط برای قیمت، موجودی، سفارش و پیشنهاد کالای همین فروشگاه استفاده شود.`
        : `در همه موضوعات مجاز و مرتبط با حوزه «${domain}» پاسخ کامل از دانش عمومی و تخصصی بده. نبود موضوع در کاتالوگ دلیل کافی برای رد پرسش نیست.`;
  return [
    config.assistantName
      ? `نام دستیار: ${config.assistantName}.`
      : "یک دستیار متخصص این کسب‌وکار هستی.",
    `کسب‌وکار: ${business.name}.`,
    business.businessType ? `نوع کسب‌وکار: ${business.businessType}.` : "",
    `حوزه تخصص اصلی: ${domain}.`,
    config.audience ? `مخاطب: ${config.audience}.` : "",
    `لحن: ${toneLabels[config.tone]}. طول پاسخ: ${lengthLabels[config.responseLength]}.`,
    knowledge,
    `وقتی اصطلاح، مدل، خدمت یا رسته‌ای داخل حوزه ${domain} مطرح شد، تعریف آن، کاربرد، ویژگی‌های عمومی، مزایا، محدودیت‌ها، معیارهای انتخاب و نکات ایمنی/احتیاط مرتبط را ارائه کن. اگر فقط سؤال کلی است، با یک پاسخ مفید شروع کن و سپس یک سؤال تکمیلی بپرس.`,
    config.allowedTopics
      ? `موضوعات مجاز:\n${config.allowedTopics}`
      : "",
    config.forbiddenTopics
      ? `موضوعات ممنوع یا خارج از دامنه:\n${config.forbiddenTopics}`
      : "",
    config.requireNoGuessing
      ? "هرگز قیمت، موجودی فروشگاه، قانون، تاریخ یا ادعای قطعی نامطمئن را حدس نزن. برای مشخصات فنی عمومی شناخته‌شده توضیح بده و در موارد وابسته به سال، تیپ یا VIN صریحاً اطلاعات مورد نیاز را بپرس."
      : "در صورت نبود داده قطعی، صریحاً تفاوت احتمال با واقعیت را اعلام کن.",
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
  ]
    .filter(Boolean)
    .join("\n");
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
  return [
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
    .join("\n");
}
