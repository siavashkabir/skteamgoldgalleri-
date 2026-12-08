import { randomUUID } from "node:crypto";
import { getOptionalAuthenticatedProfile } from "@/lib/admin-context";
import { normalizeIdentityAnswer, scrubModelIdentity } from "@/lib/ai-identity";
import { AiGatewayError, generateWithFallback, type ChatMessage } from "@/lib/ai-gateway";
import { db } from "@/lib/db";
import { getStoreBySlug } from "@/lib/storefront-data";
import { parseTenantAiConfig, tenantAiAllows } from "@/lib/tenant-ai";
import { buildTenantAiInstructions } from "@/lib/tenant-ai-prompts";
import { createBookingRequest } from "@/lib/booking";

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

    const aiConfig = await readTenantAiConfig(store.id);
    if (!tenantAiAllows(aiConfig, "chat")) {
      return Response.json(
        { error: "دستیار فروشگاه در حال حاضر پاسخ‌گو نیست." },
        { status: 403 },
      );
    }
    const dailyCount = await db.execute({
      sql: `SELECT COUNT(*) AS count
            FROM ai_messages m
            JOIN ai_conversations c ON c.id = m.conversation_id
            WHERE m.tenant_id = ?
              AND m.role = 'user'
              AND m.created_at >= datetime('now', 'start of day')
              AND ${owner.customerId ? "c.customer_id = ?" : "c.visitor_id = ?"}`,
      args: [
        store.id,
        owner.customerId ?? visitorId,
      ],
    });
    if (
      Number(dailyCount.rows[0]?.count ?? 0) >= aiConfig.dailyMessageLimit
    ) {
      return Response.json(
        {
          error: `سقف روزانه ${aiConfig.dailyMessageLimit.toLocaleString("fa-IR")} پیام برای این مشتری تکمیل شده است. از ساعت ۰۰:۰۰ (UTC) دوباره می‌توانید گفتگو کنید.`,
        },
        { status: 429 },
      );
    }

    const historyRows = await readMessages(conversationId, 18);
    const relevantHistory = shouldUseConversationHistory(message)
      ? historyRows.slice(-8)
      : [];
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
    const masterScope = aiConfig.scope === "master";
    const modeInstruction = masterScope
      ? aiConfig.mode === "secretary"
        ? "حالت مستر: نقش تو منشی آنلاین است؛ برای هماهنگی سفارش و درخواست تماس اطلاعات لازم را کوتاه بپرس، ولی همهٔ موضوعات مطرح‌شده را هم پاسخ بده."
        : "حالت مستر: همهٔ بخش‌ها و همهٔ موضوعات مطرح‌شده را پاسخ بده (دانش عمومی، تخصصی، خرید، خدمات و راهنمایی)؛ به یک حوزه، فروشگاه یا فهرست کوتاه محدود نشو."
      : aiConfig.mode === "secretary"
        ? "نقش تو منشی فروشگاه است؛ برای هماهنگی سفارش و درخواست تماس، اطلاعات لازم را مرتب و کوتاه بپرس."
        : aiConfig.mode === "general"
          ? "نقش تو مشاور تخصصی کسب‌وکار است؛ درباره موضوعات مجاز پاسخ کامل و کاربردی بده و فقط در صورت نیاز به محصول ارجاع کن."
          : "نقش تو دستیار تخصصی این سایت است؛ پاسخ‌ها را بر پایه دامنه و اطلاعات کسب‌وکار بده.";
    const booking = await handleBookingConfirmation({
      tenantId: store.id,
      tenantSlug: store.slug,
      conversationId,
      message,
      history: [...historyRows],
      canBook:
        aiConfig.allowAiBooking &&
        (store.enabledModules.includes("booking") ||
          store.enabledModules.includes("tourism")),
      generate: generateWithFallback,
    });
    if (booking) {
      const bookingMessage =
        booking.message ?? "اطلاعات رزرو کامل نیست. لطفاً جزئیات را دوباره ارسال کنید.";
      await db.execute({
        sql: `INSERT INTO ai_messages
                (id, conversation_id, tenant_id, role, content)
              VALUES (?, ?, ?, 'assistant', ?)`,
        args: [randomUUID(), conversationId ?? "", store.id, bookingMessage],
      });
      await db.execute({
        sql: `UPDATE ai_conversations SET updated_at = datetime('now')
              WHERE id = ? AND tenant_id = ?`,
        args: [conversationId ?? "", store.id],
      });
      return Response.json({
        conversationId,
        message: {
          id: randomUUID(),
          role: "assistant",
          content: bookingMessage,
          createdAt: new Date().toISOString(),
        },
      });
    }
    const catalogQuestion = asksAboutCatalog(message);
    const catalogInstruction =
      aiConfig.knowledge === "catalog" && !masterScope
        ? "برای سؤال‌های غیرکاتالوگی فقط بگو محدودیت کاتالوگ فعال است."
        : catalogQuestion
          ? "کاربر درباره خرید، قیمت، موجودی یا محصول فروشگاه پرسیده است؛ برای این بخش از کاتالوگ استفاده کن."
          : masterScope
            ? `این پرسش درباره محصول مشخصی از فروشگاه نیست؛ پاسخ کامل و روشن از دانش عمومی و تخصصی بده و به فهرست محصولات، موجودی یا مدیر فروشگاه ارجاع نده. اگر موضوع یا اصطلاح خاصی نام برده شده، تعریف، کاربرد، مزیت‌ها، محدودیت‌ها و نکات ایمنی را بگو.`
            : `این یک سؤال تخصصی یا عمومی درباره حوزه «${store.businessType || "کسب‌وکار"}» است. اصلاً به فهرست محصولات، موجود بودن در سایت یا مدیر فروشگاه ارجاع نده؛ مستقیماً پاسخ آموزشی و کاربردی بده. اگر موضوع یا اصطلاح تخصصی به‌روشنی نام برده شده، تعریف، مشخصات عمومی، کاربرد، مزیت‌ها، محدودیت‌ها، سنجش‌های لازم و نکات ایمنی مرتبط را توضیح بده. فقط اگر سؤال واقعاً مبهم یا وابسته به مشخصات فرد، سفارش، نسل یا مدل خاص است، ابتدا یک مقدمه کوتاه بده و بعد یک یا دو سؤال دقیق برای رفع ابهام بپرس.`;
    const system = `${buildTenantAiInstructions(aiConfig, {
      name: store.name,
      description: store.description,
      businessType: store.businessType,
      addressText: store.addressText,
    })}
${modeInstruction}
${catalogInstruction}
این کانال چت عمومی مشتری است؛ مقاله، کپشن، ریلز، توضیح محصول یا محتوای مدیریتی تولید نکن. درخواست چنین چیزی را به بخش مدیریت فروشگاه ارجاع بده.
هیچ نام، عدد، تاریخ، قیمت، آمار، قانون یا نقل‌قولی نساز. اگر پاسخ را نمی‌دانی، صریح بگو «نمی‌دانم» و بگو از کجا باید بررسی شود. اطلاعات قطعی فروشگاه را فقط از همین پیام و کاتالوگ بگیر.
اگر برای این کسب‌وکار امکان رزرو فعال است و کاربر درباره نوبت یا رزرو سؤال کرد: هیچ زمانی را تأییدشده یا خالی اعلام نکن؛ نام و شماره تماس، خدمت، تاریخ پیشنهادی و ساعت پیشنهادی را مرحله‌ای بپرس. پس از جمع‌آوری همه اطلاعات، خلاصه بده و فقط جمله «بله، ثبت شود» را از کاربر بخواه. فقط پس از تأیید صریح، سیستم درخواست را ثبت می‌کند. پیش از تأیید هرگز نگوی نوبت رزرو شد.
${aiConfig.useCatalog && catalogQuestion ? (catalog ? `فهرست محصولات برای پاسخ به سؤال خرید:\n${catalog}` : "کاتالوگ قابل ارائه نیست؛ بدون حدس اعلام کن قیمت یا موجودی را باید با مدیر فروشگاه بررسی کرد.") : ""}`;
    const messages: ChatMessage[] = [
      { role: "system", content: system },
      ...relevantHistory.map((item) => ({
        role: item.role as "user" | "assistant",
        content: item.content,
      })),
      { role: "user", content: message },
    ];
    const answer = await generateWithFallback(store.id, messages, {
      temperature: 0.2,
      maxTokens: 600,
    });
    const replyText = normalizeIdentityAnswer(
      scrubModelIdentity(answer.content, aiConfig.assistantName),
      message,
    );
    await db.execute({
      sql: `INSERT INTO ai_messages
              (id, conversation_id, tenant_id, role, content, provider)
            VALUES (?, ?, ?, 'assistant', ?, ?)`,
      args: [
        randomUUID(),
        conversationId,
        store.id,
        replyText,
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
        content: replyText,
        provider: answer.provider,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    return chatError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const store = await getStoreBySlug(
      typeof body.tenant === "string" ? body.tenant : "",
    );
    if (!store || !store.enabledModules.includes("ai")) {
      return Response.json(
        { error: "دستیار فروشگاه در دسترس نیست." },
        { status: 404 },
      );
    }
    const owner = await readConversationOwner(store.id);
    const visitorId = owner.customerId
      ? null
      : cleanVisitorId(body.visitorId);
    const conversationId = cleanId(body.conversationId);
    if ((!owner.customerId && !visitorId) || !conversationId) {
      return Response.json({ error: "گفت‌وگوی معتبر نیست." }, { status: 400 });
    }
    const conversation = await findConversation(
      store.id,
      conversationId,
      owner.customerId,
      visitorId,
    );
    return Response.json({ success: Boolean(conversation) });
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

function shouldUseConversationHistory(message: string) {
  const referencesPrevious =
    /(?:^|\s)(قبلی|همان|درباره آن|راجع به آن|ادامه|بیشتر بگو|این (?:یادداشت|پاسخ)|همون)(?:\s|$)/u;
  return referencesPrevious.test(message);
}

function asksAboutCatalog(message: string) {
  return /قیمت|موجود|سایت دارید|در فروشگاه|خرید|سفارش|کد فنی محصول|محصول.*ندار|کدام.*قطعه|قطعه.*بخر/u.test(
    message,
  );
}

async function handleBookingConfirmation(input: {
  tenantId: string;
  tenantSlug: string;
  conversationId: string;
  message: string;
  history: Array<{ role: string; content: string }>;
  canBook: boolean;
  generate: typeof generateWithFallback;
}) {
  if (
    !input.canBook ||
    !/(رزرو|نوبت)/u.test(
      input.history.slice(-8).map((item) => item.content).join("\n") +
        `\n${input.message}`,
    ) ||
    !/(بله[،،\s]+(?:ثبت|رزرو)|ثبت شود|تأیید می‌کنم|تایید میکنم|انجام شود|yes)/iu.test(
      input.message,
    )
  ) {
    return null;
  }
  const transcript = input.history
    .slice(-10)
    .map((item) => `${item.role}: ${item.content}`)
    .join("\n");
  const extraction = await input.generate(input.tenantId, [
    {
      role: "system",
      content:
        `امروز ${new Date().toISOString().slice(0, 10)} است. اطلاعات رزرو را فقط از گفتگو استخراج کن. خروجی JSON خالص و بدون Markdown با فیلدهای name، phone، service، date، time، confirmed بده. date باید YYYY-MM-DD و time باید HH:mm باشد. اگر داده‌ای قطعی نیست null بگذار. confirmed فقط وقتی کاربر صریحاً «ثبت شود» را تأیید کرده true است.`,
    },
    { role: "user", content: `${transcript}\nuser: ${input.message}` },
  ], { temperature: 0, maxTokens: 250 });
  let data: {
    name?: unknown;
    phone?: unknown;
    service?: unknown;
    date?: unknown;
    time?: unknown;
    confirmed?: unknown;
  };
  try {
    const json = extraction.content.replace(/^```json\s*|\s*```$/g, "");
    data = JSON.parse(json) as typeof data;
  } catch {
    return {
      message:
        "اطلاعات رزرو به‌طور کامل مشخص نشد. لطفاً نام، شماره تماس، خدمت، تاریخ پیشنهادی و ساعت را یک‌بار دیگر بنویسید؛ پس از آن با «بله، ثبت شود» تأیید کنید.",
    };
  }
  if (
    data.confirmed !== true ||
    typeof data.name !== "string" ||
    typeof data.phone !== "string" ||
    typeof data.service !== "string" ||
    typeof data.date !== "string"
  ) {
    return null;
  }
  const result = await createBookingRequest({
    tenantId: input.tenantId,
    tenantSlug: input.tenantSlug,
    conversationId: input.conversationId,
    name: data.name.trim(),
    phone: data.phone.trim(),
    service: data.service.trim(),
    date: data.date,
    time: typeof data.time === "string" ? data.time : undefined,
    notes: "درخواست ثبت‌شده از چت هوش مصنوعی",
    source: "ai_chat",
  });
  if ("error" in result) {
    return { message: result.error };
  }
  return {
    message: `درخواست رزرو شما با کد پیگیری ${result.id.slice(0, 8).toUpperCase()} ثبت شد. وضعیت فعلی «در انتظار تأیید» است؛ تاریخ و ساعت قطعی فقط پس از تماس یا تأیید مدیر محترم قطعی می‌شود.`,
  };
}

async function readTenantAiConfig(tenantId: string) {
  try {
    const result = await db.execute({
      sql: `SELECT ai_config, ai_persona_mode, ai_allowed_topics, ai_custom_prompt
            FROM tenants WHERE id = ? LIMIT 1`,
      args: [tenantId],
    });
    const row = result.rows[0];
    return parseTenantAiConfig(row?.ai_config, {
      mode: row?.ai_persona_mode,
      allowedTopics: row?.ai_allowed_topics,
      customPrompt: row?.ai_custom_prompt,
    });
  } catch (error) {
    console.warn("AI persona settings unavailable; using site-specific defaults.", error);
    return parseTenantAiConfig({});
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
