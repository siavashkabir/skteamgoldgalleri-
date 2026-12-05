import { getSuperAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import { generateWithFallback, type ChatMessage } from "@/lib/ai-gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await getSuperAdminContext();
    const body = (await request.json()) as {
      tenantId?: unknown;
      messages?: unknown;
      persona?: {
        mode?: string;
        allowedTopics?: string;
        customPrompt?: string;
      };
    };

    const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
    if (!tenantId) {
      return Response.json({ error: "فروشگاه مشخص نشده است." }, { status: 400 });
    }

    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    if (!rawMessages.length) {
      return Response.json({ error: "پیام خالی است." }, { status: 400 });
    }

    const messages: ChatMessage[] = [];
    for (const msg of rawMessages) {
      if (!msg || typeof msg !== "object") continue;
      const m = msg as Record<string, unknown>;
      const role = m.role === "assistant" ? "assistant" : "user";
      const content = typeof m.content === "string" ? m.content.trim() : "";
      if (!content) continue;

      let fullContent = content;
      if (Array.isArray(m.files) && m.files.length > 0) {
        const fileDescs = m.files
          .map((f: unknown) => {
            if (!f || typeof f !== "object") return "";
            const file = f as Record<string, unknown>;
            const name = typeof file.name === "string" ? file.name : "";
            const url = typeof file.url === "string" ? file.url : "";
            return name ? `[فایل: ${name}${url ? ` (${url})` : ""}]` : "";
          })
          .filter(Boolean)
          .join("\n");
        if (fileDescs) fullContent = `${fileDescs}\n${content}`;
      }

      messages.push({ role, content: fullContent });
    }

    if (!messages.length) {
      return Response.json({ error: "پیام خالی است." }, { status: 400 });
    }

    let tenantName = "فروشگاه";
    let tenantDescription = "";
    let tenantTheme = "";
    try {
      const result = await db.execute({
        sql: `SELECT name, description, theme_settings FROM tenants WHERE id = ? LIMIT 1`,
        args: [tenantId],
      });
      const row = result.rows[0];
      if (row) {
        tenantName = String(row.name ?? "فروشگاه");
        tenantDescription = row.description ? String(row.description).slice(0, 1000) : "";
        tenantTheme = row.theme_settings ? String(row.theme_settings).slice(0, 500) : "";
      }
    } catch {
      // ignore
    }

    const persona = body.persona ?? {};
    const mode = persona.mode === "secretary" || persona.mode === "general" ? persona.mode : "site";
    const allowedTopics = typeof persona.allowedTopics === "string" ? persona.allowedTopics : "";
    const customPrompt = typeof persona.customPrompt === "string" ? persona.customPrompt : "";

    const modeInstruction =
      mode === "secretary"
        ? "نقش تو منشی فروشگاه است؛ برای هماهنگی سفارش و درخواست تماس، اطلاعات لازم را مرتب و کوتاه بپرس."
        : mode === "general"
          ? "نقش تو پاسخگویی عمومی است؛ فقط درباره موضوعات مجاز زیر پاسخ بده و موارد خارج دامنه را به‌صراحت خارج از دامنه اعلام کن."
          : "نقش تو دستیار تخصصی این سایت است؛ پاسخ‌ها را بر پایه محصولات، خدمات و اطلاعات همان فروشگاه بده.";

    const topicsInstruction = allowedTopics
      ? `موضوعات مجاز:\n${allowedTopics}`
      : "";
    const customInstruction = customPrompt
      ? `دستورالعمل اختصاصی مالک فروشگاه:\n${customPrompt}`
      : "";

    const system = `تو دستیار فروشگاه «${tenantName}» هستی. ${modeInstruction} فقط پاسخ کوتاه، مؤدب و فارسی بده. اطلاعات ناموجود را حدس نزن و برای جزئیات تأمین‌نشده به مدیر فروشگاه ارجاع بده.
${topicsInstruction}
${customInstruction}
${tenantDescription ? `معرفی فروشگاه: ${tenantDescription}\n` : ""}${tenantTheme ? `تم فروشگاه: ${tenantTheme}\n` : ""}`;

    const chatMessages: ChatMessage[] = [
      { role: "system", content: system },
      ...messages,
    ];

    const result = await generateWithFallback(tenantId, chatMessages, {
      temperature: 0.3,
      maxTokens: 800,
    });

    return Response.json({
      reply: result.content,
      provider: result.provider,
      model: result.model,
    });
  } catch (error) {
    console.error("AI chat failed", error);
    return Response.json(
      { error: "پاسخ‌گویی دستیار فعلاً امکان‌پذیر نیست." },
      { status: 500 },
    );
  }
}
