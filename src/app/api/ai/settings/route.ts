import { requireTenantModule } from "@/lib/admin-context";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODES = ["site", "secretary", "general"] as const;

export async function GET() {
  try {
    const { tenantId } = await requireTenantModule("ai");
    const result = await db.execute({
      sql: `SELECT ai_persona_mode, ai_allowed_topics, ai_custom_prompt
            FROM tenants WHERE id = ? LIMIT 1`,
      args: [tenantId],
    });
    const row = result.rows[0];
    return Response.json({
      mode: validMode(row?.ai_persona_mode),
      allowedTopics: row?.ai_allowed_topics == null ? "" : String(row.ai_allowed_topics),
      customPrompt: row?.ai_custom_prompt == null ? "" : String(row.ai_custom_prompt),
    });
  } catch (error) {
    console.error("Could not load AI settings", error);
    return Response.json({ error: "تنظیمات هوش مصنوعی قابل خواندن نیست." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { tenantId } = await requireTenantModule("ai");
    const body = await request.json() as Record<string, unknown>;
    const mode = validMode(body.mode);
    const allowedTopics = text(body.allowedTopics).slice(0, 2000);
    const customPrompt = text(body.customPrompt).slice(0, 5000);
    await db.execute({
      sql: `UPDATE tenants
            SET ai_persona_mode = ?, ai_allowed_topics = ?, ai_custom_prompt = ?,
                updated_at = datetime('now')
            WHERE id = ?`,
      args: [mode, allowedTopics, customPrompt, tenantId],
    });
    return Response.json({ ok: true, mode, allowedTopics, customPrompt });
  } catch (error) {
    console.error("Could not save AI settings", error);
    return Response.json({ error: "تنظیمات هوش مصنوعی ذخیره نشد." }, { status: 500 });
  }
}

function validMode(value: unknown): (typeof MODES)[number] {
  return typeof value === "string" && MODES.includes(value as (typeof MODES)[number])
    ? value as (typeof MODES)[number]
    : "site";
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
