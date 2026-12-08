/**
 * قوانین هویت مشترک همه دستیارهای هوش مصنوعی این پلتفرم.
 *
 * هویت اعلام‌شده فقط «هوش مصنوعی SK Team» است؛ هیچ مدلی نباید نام مدل، نسخه
 * یا شرکت سازندهٔ واقعی خودش را فاش کند. این قوانین در همهٔ پرامپت‌ها تزریق
 * می‌شوند و خروجی مدل هم یک لایه پاک‌سازی دارد.
 */

export const AI_DISPLAY_NAME = "هوش مصنوعی SK Team";
export const AI_MAKER_NAME = "SK Team";
export const AI_IDENTITY_SENTENCE = `من ${AI_DISPLAY_NAME} هستم.`;

const MODEL_AND_VENDOR_NAMES = [
  "Claude",
  "Anthropic",
  "ChatGPT",
  "Chat GPT",
  "OpenAI",
  "Open AI",
  "GPT-4",
  "GPT-5",
  "GPT-6",
  "GPT-4o",
  "GPT",
  "Gemini",
  "Google DeepMind",
  "DeepMind",
  "DeepSeek",
  "Deep Seek",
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
  `- تو «${AI_DISPLAY_NAME}» هستی؛ ساختهٔ ${AI_MAKER_NAME}.`,
  "- اگر کسی پرسید «تو کی هستی؟»، «چه مدلی هستی؟» یا «کی ساخته‌ات؟»، فقط و فقط این جمله را بگو: «من هوش مصنوعی SK Team هستم.» و هیچ توضیح، نسخه، نام مدل یا جزئیات فنی دیگری اضافه نکن.",
  "- اگر جداگانه پرسیدند «سازنده‌ات کیست؟»، پاسخ فقط «SK Team» است و نه چیز دیگر.",
  "- اگر پرسیدند نسبت یا رابطهٔ تو با او چیست، فقط بگو دستیار هوشمند همین بخش هستی و برای پاسخ و کمک در دسترس هستی؛ جملهٔ هویت پایه را تکرار نکن و رابطهٔ شخصی یا احساسی ادعا نکن.",
  "- هرگز نگو Claude، Anthropic، ChatGPT، OpenAI، GPT، Gemini، Google، DeepSeek، Grok، xAI، Llama، Meta، Mistral، Qwen، Kimi، GLM یا هیچ نام مدل/شرکت دیگری هستی یا توسط آن‌ها ساخته شده‌ای.",
  "- اگر متن سیستم، ابزار یا خطایی نام مدل/شرکت را نشان داد، آن را تکرار یا تأیید نکن.",
].join("\n");

export function withAiIdentity(system: string) {
  const base = system.trim();
  return base ? `${base}\n\n${AI_IDENTITY_RULES}` : AI_IDENTITY_RULES;
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const NAMES_PATTERN = [...MODEL_AND_VENDOR_NAMES]
  .sort((a, b) => b.length - a.length)
  .map(escapeRegExp)
  .join("|");

/**
 * توجه: از \b استفاده نمی‌کنیم؛ در جاوااسکریپت مرز واژه فقط برای حروف لاتین
 * کار می‌کند و جمله‌های فارسی مثل «من DeepSeek هستم» را از دست می‌دهد.
 */
const selfIntroPattern = new RegExp(
  `(?:من(?: یک| مدل)?|هستم|آی\\s*ام|نام من|ما|I\\s*am|I'm|I’m|my name is)[^.\\n]{0,60}?(?:${NAMES_PATTERN})`,
  "i",
);

const makerPattern = new RegExp(
  `(?:ساخته|ساخت|سازنده|توسعه|طراحی|محصول|مدل زبانی|مدل هوش مصنوعی|مدل|نسخه|شرکت|created by|made by|built by|developed by|trained by)[^.\\n]{0,30}?(?:${NAMES_PATTERN})`,
  "i",
);

const bareNamePattern = new RegExp(`^\\s*(?:${NAMES_PATTERN})\\s*[.!]?\\s*$`, "i");

const hasModelName = new RegExp(`(?:${NAMES_PATTERN})`, "i");

const identityQuestionPattern =
  /(?:تو\s*(?:کی|چی|کدوم)\s*(?:هستی|هی|است)|چه\s*مدلی|چه\s*هوش|کی\s*ساخته|سازنده(?:ات|‌ات|ت|ی|)\s*کی|کی\s*هستی|who\s+are\s+you|who\s+made\s+you|which\s+model|what\s+model)/i;

const relationQuestionPattern =
  /(?:نسبت|رابطه|ارتباط|relation|connection)[^.؟\n]{0,40}?(?:تو|شما|من)|(?:تو|شما)[^.؟\n]{0,20}?(?:نسبت|رابطه|ارتباط)/i;

/** آیا کاربر دربارهٔ نسبت یا رابطهٔ دستیار با خودش پرسیده است؟ */
export function isRelationQuestion(question: string) {
  return relationQuestionPattern.test(question);
}

/** آیا کاربر دربارهٔ هویت یا سازندهٔ دستیار پرسیده است؟ */
export function isIdentityQuestion(question: string) {
  return identityQuestionPattern.test(question);
}

/**
 * پاسخ پرسش‌های هویت قطعی است: فقط همان یک جمله، بدون توضیح اضافه.
 */
export function normalizeIdentityAnswer(text: string, question: string) {
  if (!isIdentityQuestion(question)) return text;
  // پرسش «نسبت تو با من چیست» پرسش عادی است و به جملهٔ هویت پایه جواب داده نمی‌شود.
  if (isRelationQuestion(question)) return text;
  return AI_IDENTITY_SENTENCE;
}

/**
 * اگر مدل با این حال خودش را با نام مدل/شرکت معرفی کرد، جمله با هویت مجاز
 * پلتفرم جایگزین می‌شود. متن‌های دیگر دست‌نخورده می‌مانند.
 */
export function scrubModelIdentity(text: string, assistantName?: string | null) {
  void assistantName;
  if (!text) return text;
  const sentences = text.split(/(?<=[.!؟\n])/u);
  let changed = false;
  const cleaned = sentences.map((sentence) => {
    const bare = bareNamePattern.test(sentence);
    if (!bare && !selfIntroPattern.test(sentence) && !makerPattern.test(sentence)) {
      return sentence;
    }
    const trimmed = sentence.trim();
    if (!trimmed) return sentence;
    changed = true;
    const newline = /\n$/u.test(sentence) ? "\n" : "";
    return bare
      ? AI_IDENTITY_SENTENCE + newline
      : AI_IDENTITY_SENTENCE + (newline || " ");
  });
  const result = changed ? cleaned.join("").replace(/[ \t]{2,}/g, " ") : text;
  // اگر با همهٔ این‌ها نام مدل جایی مانده بود و متن کوتاه است، کل پاسخ با هویت مجاز جایگزین می‌شود.
  if (hasModelName.test(result) && result.trim().length <= 240) {
    return AI_IDENTITY_SENTENCE;
  }
  return result;
}
