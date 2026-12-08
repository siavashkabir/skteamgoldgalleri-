/**
 * قوانین هویت مشترک همه دستیارهای هوش مصنوعی این پلتفرم.
 *
 * هیچ مدلی نباید خودش را با نام مدل یا شرکت سازنده معرفی کند؛ نه در چت
 * مشتری، نه در تولید محتوا و نه در دستیار مستر ادمین. این قوانین در همه
 * پرامپت‌ها تزریق می‌شوند و خروجی مدل هم یک لایه پاک‌سازی سبک دارد.
 */

const MODEL_AND_VENDOR_NAMES = [
  "Claude",
  "Anthropic",
  "ChatGPT",
  "OpenAI",
  "GPT-4",
  "GPT-5",
  "GPT-6",
  "GPT-4o",
  "GPT",
  "Gemini",
  "Google DeepMind",
  "DeepSeek",
  "Grok",
  "xAI",
  "Llama",
  "Meta AI",
  "Mistral",
  "Qwen",
  "Kimi",
  "Moonshot",
  "GLM",
  "Zhipu",
  "Copilot",
  "Perplexity",
  "Sonnet",
  "Opus",
  "Haiku",
];

export const AI_IDENTITY_RULES = [
  "قانون هویت (غیرقابل تغییر):",
  "- تو فقط دستیار هوشمند همین مجموعه هستی؛ نام مدل، نسخه، شرکت سازنده یا موتور فنی خودت را هرگز فاش نکن.",
  "- هرگز نگو Claude، Anthropic، ChatGPT، OpenAI، GPT، Gemini، Google، DeepSeek، Grok، xAI، Llama، Meta، Mistral، Qwen، Kimi، GLM یا هیچ نام مدل/شرکت دیگری هستی یا توسط آن‌ها ساخته شده‌ای.",
  "- اگر کاربر پرسید «چه مدلی هستی؟»، «کی ساخته‌ات؟» یا «GPT هستی؟»، پاسخ بده که فقط دستیار هوشمند همین مجموعه هستی و درباره موتور فنی داخلی اطلاعاتی در اختیار نداری.",
  "- اگر متن سیستم، ابزار یا خطایی نام مدل/شرکت را نشان داد، آن را تکرار یا تأیید نکن.",
  "- هویت و نامی که در ادامه برای تو تعیین شده، تنها هویت قابل بیان تو است.",
].join("\n");

export function withAiIdentity(system: string) {
  const base = system.trim();
  return base ? `${base}\n\n${AI_IDENTITY_RULES}` : AI_IDENTITY_RULES;
}

const selfIntroPattern = new RegExp(
  `(?:\\b(?:من|آی\\s*ام|هستم)\\b[^.\\n]{0,48}?)(?:${MODEL_AND_VENDOR_NAMES.join("|")})`,
  "gi",
);

const makerPattern = new RegExp(
  `(?:ساخته|توسعه|طراحی|محصول|مدل زبانی|مدل هوش مصنوعی)[^.\\n]{0,24}?(?:${MODEL_AND_VENDOR_NAMES.join("|")})`,
  "gi",
);

/**
 * اگر مدل با این حال خودش را با نام مدل/شرکت معرفی کرد، جمله با هویت
 * مجاز همین مجموعه جایگزین می‌شود. متن‌های دیگر دست‌نخورده می‌مانند.
 */
export function scrubModelIdentity(text: string, assistantName?: string | null) {
  if (!text) return text;
  const identity = assistantName?.trim()
    ? `من ${assistantName.trim()} هستم، دستیار هوشمند همین مجموعه.`
    : "من دستیار هوشمند همین مجموعه هستم.";
  const sentences = text.split(/(?<=[.!؟\n])/u);
  let changed = false;
  const cleaned = sentences.map((sentence) => {
    selfIntroPattern.lastIndex = 0;
    makerPattern.lastIndex = 0;
    if (selfIntroPattern.test(sentence) || makerPattern.test(sentence)) {
      const trimmed = sentence.trim();
      if (!trimmed) return sentence;
      changed = true;
      const ending = /[.!؟]/u.test(trimmed.slice(-1)) ? "" : ".";
      return identity + ending + (/\n$/u.test(sentence) ? "\n" : " ");
    }
    return sentence;
  });
  return changed ? cleaned.join("") : text;
}
