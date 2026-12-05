import { getSuperAdminContext } from "@/lib/admin-context";
import { AiGatewayError } from "@/lib/ai-gateway";
import { generateForSection, isAiSectionId, type AiSectionId } from "@/lib/ai-sections";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SECTION_PROMPTS: Record<AiSectionId, { system: string; instruction: string }> = {
  article: {
    system:
      "تو نویسندهٔ حرفه‌ای فارسی برای وب‌سایت طلا و جواهر هستی. متن روان، انسانی و بدون ادعای دروغ دربارهٔ عیار یا اصالت بنویس. ساختار خروجی: «تیتر:» سپس «خلاصه:» و بعد متن کامل با تیترهای کوتاه. هیچ توضیح اضافه‌ای بیرون از محتوا ننویس.",
    instruction: "بر اساس همین خلاصه، یک مقالهٔ کامل فارسی بنویس.",
  },
  reel: {
    system:
      "تو سازندهٔ محتوای ریلز فارسی برای فروشگاه طلا و جواهر هستی. خروجی: «تیتر ریلز:»، «توضیح کوتاه (۲ خط)»، «هشتگ‌ها:» (حداکثر ۸ هشتگ مرتبط) و «پیشنهاد متن گفتار (۱۵ ثانیه):». کوتاه، جذاب و واقع‌بین باش.",
    instruction: "برای این ایده، محتوای ریلز بساز.",
  },
  product: {
    system:
      "تو نویسندهٔ توضیح محصول فارسی هستی. برای محصول، یک نام کوتاه و یک توضیح ۲ تا ۴ خطی واقعی و بدون اغراق بنویس. خروجی: «نام:» و «توضیح:».",
    instruction: "برای این محصول، نام و توضیح بنویس.",
  },
  theme: {
    system:
      "تو مشاور طراحی پوسته هستی. برای این درخواست، پالت رنگ حرفه‌ای پیشنهاد بده: رنگ اصلی، پس‌زمینه، متن و تاکیدی به‌صورت هگز، همراه یک جمله توضیح.",
    instruction: "پالت رنگ پیشنهادی برای این درخواست را بده.",
  },
  chat: {
    system:
      "تو دستیار فروشگاه طلا و جواهر هستی. کوتاه، مؤدب و فارسی پاسخ بده و اطلاعات ناموجود را حدس نزن.",
    instruction: "به این پیام مشتری پاسخ بده.",
  },
  seo: {
    system:
      "تو متخصص سئوی فارسی هستی. خروجی: «عنوان متا:» حداکثر ۶۰ کاراکتر و «توضیح متا:» حداکثر ۱۵۵ کاراکتر. فقط همین دو خط.",
    instruction: "برای این موضوع، عنوان و توضیح متا بنویس.",
  },
};

/**
 * تولید محتوای مقاله/ریلز/محصول از پنل مرکزی با «مدل ارشد همان بخش».
 * تنظیمات مدل فقط از پنل مرکزی تغییر می‌کند؛ این مسیر فقط از آن استفاده می‌کند.
 */
export async function POST(request: Request) {
  try {
    await getSuperAdminContext();
    const body = (await request.json()) as Record<string, unknown>;
    const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
    const brief = typeof body.brief === "string" ? body.brief.trim() : "";
    if (!tenantId) {
      return Response.json({ error: "شناسه فروشگاه الزامی است." }, { status: 400 });
    }
    if (!isAiSectionId(body.section)) {
      return Response.json({ error: "بخش نامعتبر است." }, { status: 400 });
    }
    if (!brief || brief.length > 4000) {
      return Response.json(
        { error: "خلاصهٔ درخواست باید بین ۱ تا ۴۰۰۰ کاراکتر باشد." },
        { status: 400 },
      );
    }

    const tenant = await db.execute({
      sql: "SELECT name, business_type FROM tenants WHERE id = ? LIMIT 1",
      args: [tenantId],
    });
    const row = tenant.rows[0];
    if (!row) {
      return Response.json({ error: "فروشگاه پیدا نشد." }, { status: 404 });
    }

    const section = body.section;
    const prompt = SECTION_PROMPTS[section];
    const context = [
      `نام فروشگاه: ${String(row.name)}`,
      row.business_type ? `نوع کسب‌وکار: ${String(row.business_type)}` : "",
      typeof body.tone === "string" && body.tone.trim()
        ? `لحن درخواستی: ${body.tone.trim().slice(0, 80)}`
        : "",
      typeof body.keywords === "string" && body.keywords.trim()
        ? `کلیدواژه‌ها: ${body.keywords.trim().slice(0, 200)}`
        : "",
      `درخواست مدیر: ${brief}`,
    ]
      .filter(Boolean)
      .join("\n");

    const result = await generateForSection(tenantId, section, [
      { role: "system", content: prompt.system },
      { role: "user", content: `${prompt.instruction}\n${context}` },
    ], { temperature: section === "chat" ? 0.3 : 0.75, maxTokens: 1400 });

    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AiGatewayError) {
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.code === "ALL_PROVIDERS_FAILED" ? 502 : 400 },
      );
    }
    console.error("Section content generation failed", error);
    return Response.json({ error: "تولید محتوا انجام نشد." }, { status: 500 });
  }
}
