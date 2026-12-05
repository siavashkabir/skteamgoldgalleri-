import { getOptionalAuthenticatedProfile } from "@/lib/admin-context";
import { AiGatewayError, generateWithFallback, type ChatMessage } from "@/lib/ai-gateway";
import { db } from "@/lib/db";
import {
  THEME_ASSISTANT_SYSTEM_PROMPT,
  applyThemePatch,
  isThemePatchEmpty,
  parseThemeAssistantReply,
  summarizeThemeChanges,
} from "@/lib/theme-assistant";
import { parseThemeSettings } from "@/lib/theme-settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_MESSAGES = 10;
const MAX_MESSAGE_LENGTH = 4000;

type IncomingMessage = { role: "user" | "assistant"; content: string };

function readMessages(value: unknown): IncomingMessage[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;

  const messages: IncomingMessage[] = [];
  for (const item of value.slice(-MAX_MESSAGES)) {
    if (!item || typeof item !== "object") return null;
    const row = item as Record<string, unknown>;
    const role = row.role === "assistant" ? "assistant" : row.role === "user" ? "user" : null;
    if (!role) return null;
    if (typeof row.content !== "string") return null;
    const content = row.content.trim();
    if (!content || content.length > MAX_MESSAGE_LENGTH) return null;
    messages.push({ role, content });
  }

  return messages.length ? messages : null;
}

export async function POST(request: Request) {
  try {
    const profile = await getOptionalAuthenticatedProfile();
    if (!profile || profile.role !== "super_admin") {
      return Response.json(
        { error: "این بخش فقط برای مدیر کل پلتفرم در دسترس است." },
        { status: 403 },
      );
    }

    const body = (await request.json()) as { tenantId?: unknown; messages?: unknown };
    const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
    if (!tenantId) {
      return Response.json({ error: "فروشگاه انتخاب نشده است." }, { status: 400 });
    }

    const messages = readMessages(body.messages);
    if (!messages) {
      return Response.json({ error: "پیام‌های گفتگو معتبر نیستند." }, { status: 400 });
    }

    const tenantResult = await db.execute({
      sql: "SELECT id, name, theme_settings FROM tenants WHERE id = ? LIMIT 1",
      args: [tenantId],
    });
    const tenantRow = tenantResult.rows[0];
    if (!tenantRow) {
      return Response.json({ error: "فروشگاه پیدا نشد." }, { status: 404 });
    }

    const currentTheme = parseThemeSettings(tenantRow.theme_settings);
    const conversation: ChatMessage[] = [
      { role: "system", content: THEME_ASSISTANT_SYSTEM_PROMPT },
      {
        role: "system",
        content: `فروشگاه: ${String(tenantRow.name)}\nتم فعلی (JSON): ${JSON.stringify(currentTheme)}`,
      },
      ...messages,
    ];

    const result = await generateWithFallback(tenantId, conversation, {
      temperature: 0.35,
      maxTokens: 900,
    });

    const parsed = parseThemeAssistantReply(result.content);
    const nextTheme = applyThemePatch(currentTheme, parsed.patch);
    const noChange = isThemePatchEmpty(parsed.patch);

    return Response.json({
      reply:
        parsed.reply ||
        (noChange
          ? "تغییری در پوسته اعمال نشد؛ دقیق‌تر بگویید کدام رنگ یا بخش را می‌خواهید."
          : "پیش‌نمایش با تم پیشنهادی به‌روز شد."),
      theme: nextTheme,
      changes: summarizeThemeChanges(currentTheme, nextTheme),
      provider: result.provider,
      model: result.model,
    });
  } catch (error) {
    if (error instanceof AiGatewayError) {
      return Response.json(
        { error: error.message, code: error.code, attempts: error.attempts },
        { status: error.code === "ALL_PROVIDERS_FAILED" ? 502 : 400 },
      );
    }
    console.error("Theme assistant failed", error);
    return Response.json({ error: "دستیار پوسته پاسخ نداد." }, { status: 500 });
  }
}
