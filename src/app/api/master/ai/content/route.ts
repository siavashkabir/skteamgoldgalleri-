import { getSuperAdminContext } from "@/lib/admin-context";
import { AiGatewayError, generateForSection, type ChatMessage } from "@/lib/ai-gateway";
import { isSectionId } from "@/lib/ai-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SECTION_INSTRUCTIONS: Record<string, string> = {
  article:
    "یک مقالهٔ فارسی و ساختاریافته بنویس: تیتر، یک لید دو جمله‌ای، سه تا پنج بخش با زیرتیتر، جمع‌بندی و یک دعوت به اقدام. طول مناسب ۶۰۰ تا ۹۰۰ کلمه است.",
  reel:
    "یک سناریوی ریلز ۳۰ تا ۴۵ ثانیه‌ای بنویس: هوک سه ثانیه‌ای، سه تا پنج صحنه با متن روی تصویر و توضیح صداگذاری، پایان با دعوت به اقدام و در انتها ۸ تا ۱۲ هشتگ.",
  product:
    "توضیح محصول را بنویس: یک پاراگراف معرفی، پنج ویژگی به صورت بولت، مخاطب مناسب و یک جملهٔ دعوت به خرید. از اغراق و ادعای غیرقابل اثبات پرهیز کن.",
  seo:
    "خروجی را در سه بخش بده: «عنوان سئو» حداکثر ۶۰ کاراکتر، «توضیح متا» حداکثر ۱۵۵ کاراکتر و «کلیدواژه‌ها» ده عبارت جداشده با کاما.",
  theme:
    "یک پالت رنگ برای فروشگاه پیشنهاد بده: پنج رنگ با کد هکس برای primary، background، text، accent و card، سپس یک جمله دربارهٔ لحن بصری. قالب خروجی JSON باشد.",
  chat:
    "پاسخ کوتاه، مؤدب و کاربردی برای مشتری بنویس و در پایان یک پرسش برای ادامهٔ گفت‌وگو اضافه کن.",
};

export async function POST(request: Request) {
  try {
    await getSuperAdminContext();
    const body = (await request.json()) as {
      tenantId?: unknown;
      section?: unknown;
      brief?: unknown;
      tone?: unknown;
      keywords?: unknown;
    };

    const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
    const section = typeof body.section === "string" ? body.section.trim() : "";
    const brief = typeof body.brief === "string" ? body.brief.trim().slice(0, 4000) : "";
    const tone = typeof body.tone === "string" ? body.tone.trim().slice(0, 200) : "";
    const keywords = typeof body.keywords === "string" ? body.keywords.trim().slice(0, 500) : "";

    if (!tenantId) {
      return Response.json({ error: "فروشگاه مشخص نشده است." }, { status: 400 });
    }
    if (!isSectionId(section)) {
      return Response.json({ error: "بخش انتخاب‌شده معتبر نیست." }, { status: 400 });
    }
    if (!brief) {
      return Response.json({ error: "موضوع یا خلاصهٔ درخواست را بنویسید." }, { status: 400 });
    }

    const details = [
      `موضوع یا خلاصهٔ درخواست:\n${brief}`,
      tone ? `لحن مورد نظر: ${tone}` : "",
      keywords ? `کلیدواژه‌ها: ${keywords}` : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const messages: ChatMessage[] = [
      {
        role: "system",
        content: `تو نویسندهٔ محتوای فارسی فروشگاه‌های گالری طلا و جواهر هستی. ${SECTION_INSTRUCTIONS[section]} فقط متن نهایی را بدون توضیح اضافه بنویس.`,
      },
      { role: "user", content: details },
    ];

    const result = await generateForSection(tenantId, section, messages, {
      temperature: 0.6,
      maxTokens: section === "article" ? 1400 : 800,
    });

    return Response.json({
      content: result.content,
      provider: result.provider,
      model: result.model,
      source: result.source,
    });
  } catch (error) {
    if (error instanceof AiGatewayError) {
      return Response.json({ error: error.message }, { status: 502 });
    }
    console.error("AI content generation failed", error);
    return Response.json({ error: "تولید محتوا انجام نشد." }, { status: 500 });
  }
}
