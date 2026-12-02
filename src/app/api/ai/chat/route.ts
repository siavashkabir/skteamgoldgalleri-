import { randomUUID } from "node:crypto";
import { getOptionalAuthenticatedProfile } from "@/lib/admin-context";
import { AiGatewayError, generateWithFallback, type ChatMessage } from "@/lib/ai-gateway";
import { db } from "@/lib/db";
import { getStoreBySlug } from "@/lib/storefront-data";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const store = await getStoreBySlug(url.searchParams.get("tenant") ?? "");
    if (!store || !store.enabledModules.includes("ai")) {
      return Response.json({ error: "دستیار فروشگاه فعال نیست." }, { status: 404 });
    }
    const owner = await readConversationOwner(store.id);
    const requestedVisitor = cleanVisitorId(url.searchParams.get("visitor"));
    const conversationId = cleanId(url.searchParams.get("conversation"));
    const visitorId = owner.customerId ? null : requestedVisitor;
    const result = await findConversation(
      store.id,
      conversationId,
      owner.customerId,
      visitorId,
    );
    if (!result) return Response.json({ conversationId: null, messages: [] });
    const messages = await readMessages(result.id);
    return Response.json({ conversationId: result.id, messages });
  } catch (error) {
    return chatError(error);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const tenantSlug = typeof body.tenant === "string" ? body.tenant : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (!message || message.length > 6000) {
      return Response.json({ error: "پیام باید بین ۱ تا ۶۰۰۰ کاراکتر باشد." }, { status: 400 });
    }
    const store = await getStoreBySlug(tenantSlug);
    if (
      !store ||
      store.status === "suspended" ||
      !store.enabledModules.includes("ai")
    ) {
      return Response.json({ error: "فروشگاه در دسترس نیست." }, { status: 404 });
    }
    const owner = await readConversationOwner(store.id);
    const visitorId = owner.customerId ? null : cleanVisitorId(body.visitorId);
    if (!owner.customerId && !visitorId) {
      return Response.json({ error: "شناسه بازدیدکننده معتبر نیست." }, { status: 400 });
    }
    let conversationId = cleanId(body.conversationId);
    const existing = await findConversation(
      store.id,
      conversationId,
      owner.customerId,
      visitorId,
    );
    if (existing) {
      conversationId = existing.id;
    } else {
      conversationId = randomUUID();
      await db.execute({
        sql: `INSERT INTO ai_conversations
                (id, tenant_id, customer_id, visitor_id, title)
              VALUES (?, ?, ?, ?, ?)`,
        args: [
          conversationId,
          store.id,
          owner.customerId,
          visitorId,
          message.slice(0, 100),
        ],
      });
    }

    const recentCount = await db.execute({
      sql: `SELECT COUNT(*) AS count FROM ai_messages
            WHERE conversation_id = ? AND role = 'user'
              AND created_at >= datetime('now', '-10 minutes')`,
      args: [conversationId],
    });
    if (Number(recentCount.rows[0]?.count ?? 0) >= 12) {
      return Response.json(
        { error: "لطفاً چند دقیقه بعد دوباره پیام بدهید." },
        { status: 429 },
      );
    }

    const historyRows = await readMessages(conversationId, 18);
    await db.execute({
      sql: `INSERT INTO ai_messages
              (id, conversation_id, tenant_id, role, content)
            VALUES (?, ?, ?, 'user', ?)`,
      args: [randomUUID(), conversationId, store.id, message],
    });
    const products = await db.execute({
      sql: `SELECT name, description, price
            FROM products
            WHERE tenant_id = ? AND is_visible = 1
            ORDER BY rowid DESC LIMIT 20`,
      args: [store.id],
    });
    const catalog = products.rows
      .map(
        (row) =>
          `- ${String(row.name)}${row.price == null ? "" : `، قیمت ${Number(row.price).toLocaleString("fa-IR")} تومان`}${row.description ? `: ${String(row.description).slice(0, 180)}` : ""}`,
      )
      .join("\n");
    const persona = await readTenantAiPersona(store.id);
    const modeInstruction =
      persona.mode === "secretary"
        ? "نقش تو منشی فروشگاه است؛ برای هماهنگی سفارش و درخواست تماس، اطلاعات لازم را مرتب و کوتاه بپرس."
        : persona.mode === "general"
          ? "نقش تو پاسخگویی عمومی است؛ فقط درباره موضوعات مجاز زیر پاسخ بده و موارد خارج دامنه را به‌صراحت خارج از دامنه اعلام کن."
          : "نقش تو دستیار تخصصی این سایت است؛ پاسخ‌ها را بر پایه محصولات، خدمات و اطلاعات همان فروشگاه بده.";
    const topicsInstruction = persona.allowedTopics
      ? `موضوعات مجاز:\n${persona.allowedTopics}`
      : "";
    const customInstruction = persona.customPrompt
      ? `دستورالعمل اختصاصی مالک فروشگاه:\n${persona.customPrompt}`
      : "";
    const system = `تو دستیار فروشگاه «${store.name}» هستی. ${modeInstruction} فقط پاسخ کوتاه، مؤدب و فارسی بده. اطلاعات ناموجود را حدس نزن و برای جزئیات تأمین‌نشده به مدیر فروشگاه ارجاع بده.\n${topicsInstruction}\n${customInstruction}\n${store.description ? `معرفی فروشگاه: ${store.description.slice(0, 1000)}\n` : ""}${catalog ? `فهرست نمونه محصولات:\n${catalog}` : "فهرست محصول در دسترس نیست."}`;
    const messages: ChatMessage[] = [
      { role: "system", content: system },
      ...historyRows.map((item) => ({
        role: item.role as "user" | "assistant",
        content: item.content,
      })),
      { role: "user", content: message },
    ];
    const answer = await generateWithFallback(store.id, messages, {
      temperature: 0.2,
      maxTokens: 600,
    });
    await db.execute({
      sql: `INSERT INTO ai_messages
              (id, conversation_id, tenant_id, role, content, provider)
            VALUES (?, ?, ?, 'assistant', ?, ?)`,
      args: [
        randomUUID(),
        conversationId,
        store.id,
        answer.content,
        answer.provider,
      ],
    });
    await db.execute({
      sql: `UPDATE ai_conversations SET updated_at = datetime('now')
            WHERE id = ? AND tenant_id = ?`,
      args: [conversationId, store.id],
    });
    return Response.json({
      conversationId,
      message: {
        id: randomUUID(),
        role: "assistant",
        content: answer.content,
        provider: answer.provider,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    return chatError(error);
  }
}

async function readConversationOwner(tenantId: string) {
  const profile = await getOptionalAuthenticatedProfile();
  return {
    customerId:
      profile?.role === "customer" && profile.tenantId === tenantId
        ? profile.userId
        : null,
  };
}

async function findConversation(
  tenantId: string,
  conversationId: string | null,
  customerId: string | null,
  visitorId: string | null,
) {
  const result = await db.execute({
    sql: `SELECT id FROM ai_conversations
          WHERE tenant_id = ? AND (? IS NULL OR id = ?)
            AND ${customerId ? "customer_id = ?" : "visitor_id = ?"}
          ORDER BY updated_at DESC LIMIT 1`,
    args: customerId
      ? [tenantId, conversationId, conversationId, customerId]
      : [tenantId, conversationId, conversationId, visitorId],
  });
  return result.rows[0] ? { id: String(result.rows[0].id) } : null;
}

async function readMessages(conversationId: string, limit = 100) {
  const result = await db.execute({
    sql: `SELECT id, role, content, created_at
          FROM ai_messages WHERE conversation_id = ?
          ORDER BY created_at DESC, rowid DESC LIMIT ?`,
    args: [conversationId, limit],
  });
  return result.rows
    .map((row) => ({
      id: String(row.id),
      role: String(row.role),
      content: String(row.content),
      createdAt: String(row.created_at),
    }))
    .reverse();
}

function cleanVisitorId(value: unknown) {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
    ? value
    : null;
}

function cleanId(value: unknown) {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(value)
    ? value
    : null;
}

async function readTenantAiPersona(tenantId: string) {
  try {
    const result = await db.execute({
      sql: `SELECT ai_persona_mode, ai_allowed_topics, ai_custom_prompt
            FROM tenants WHERE id = ? LIMIT 1`,
      args: [tenantId],
    });
    const row = result.rows[0];
    const mode =
      row?.ai_persona_mode === "secretary" ||
      row?.ai_persona_mode === "general"
        ? row.ai_persona_mode
        : "site";
    return {
      mode,
      allowedTopics:
        row?.ai_allowed_topics == null
          ? ""
          : String(row.ai_allowed_topics).slice(0, 2000),
      customPrompt:
        row?.ai_custom_prompt == null
          ? ""
          : String(row.ai_custom_prompt).slice(0, 5000),
    };
  } catch (error) {
    console.warn("AI persona settings unavailable; using site-specific defaults.", error);
    return { mode: "site" as const, allowedTopics: "", customPrompt: "" };
  }
}

function chatError(error: unknown) {
  if (error instanceof AiGatewayError) {
    return Response.json({ error: error.message }, { status: 503 });
  }
  console.error("Storefront AI chat failed", error);
  return Response.json(
    { error: "پاسخ‌گویی دستیار فعلاً امکان‌پذیر نیست." },
    { status: 500 },
  );
}
