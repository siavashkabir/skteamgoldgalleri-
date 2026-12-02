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
    const system = `تو دستیار فروشگاه «${store.name}» هستی. فقط به پرسش‌های مربوط به این فروشگاه پاسخ کوتاه، مؤدب و فارسی بده. اطلاعات ناموجود را حدس نزن و برای سفارش یا جزئیات خاص به مدیر فروشگاه ارجاع بده.\n${store.description ? `معرفی فروشگاه: ${store.description.slice(0, 1000)}\n` : ""}${catalog ? `فهرست نمونه محصولات:\n${catalog}` : "فهرست محصول در دسترس نیست."}`;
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
