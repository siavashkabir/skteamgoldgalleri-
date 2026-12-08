import { requireTenantModule } from "@/lib/admin-context";
import { scrubModelIdentity } from "@/lib/ai-identity";
import { AiGatewayError, generateWithFallback } from "@/lib/ai-gateway";
import { db } from "@/lib/db";
import { parseTenantAiConfig, tenantAiAllows } from "@/lib/tenant-ai";
import {
  buildTenantAiInstructions,
  buildTenantContentInstructions,
} from "@/lib/tenant-ai-prompts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { tenantId } = await requireTenantModule("ai");
    const body = (await request.json()) as {
      prompt?: unknown;
      system?: unknown;
      kind?: unknown;
    };
    if (typeof body.prompt !== "string" || !body.prompt.trim()) {
      return Response.json({ error: "متن درخواست الزامی است." }, { status: 400 });
    }
    if (body.prompt.length > 12000) {
      return Response.json({ error: "متن درخواست بیش از حد طولانی است." }, { status: 413 });
    }
    const tenantResult = await db.execute({
      sql: `SELECT name, description, business_type, address_text,
                   ai_config, ai_persona_mode, ai_allowed_topics, ai_custom_prompt
            FROM tenants WHERE id = ? LIMIT 1`,
      args: [tenantId],
    });
    const tenant = tenantResult.rows[0];
    const config = parseTenantAiConfig(tenant?.ai_config, {
      mode: tenant?.ai_persona_mode,
      allowedTopics: tenant?.ai_allowed_topics,
      customPrompt: tenant?.ai_custom_prompt,
    });
    const kind =
      body.kind === "article" ||
      body.kind === "product" ||
      body.kind === "reel"
        ? body.kind
        : "general";
    const requiredCapability =
      kind === "article"
        ? "articles"
        : kind === "product"
          ? "products"
          : kind === "reel"
            ? "reels"
            : "general_info";
    if (
      !tenantAiAllows(config, "content_text") ||
      !tenantAiAllows(config, requiredCapability)
    ) {
      return Response.json(
        { error: "این قابلیت هوش مصنوعی برای فروشگاه شما در پنل مدیریت مادر خاموش است." },
        { status: 403 },
      );
    }
    const system = [
      buildTenantAiInstructions(config, {
        name: String(tenant?.name ?? "فروشگاه"),
        description:
          tenant?.description == null ? "" : String(tenant.description),
        businessType:
          tenant?.business_type == null ? "" : String(tenant.business_type),
        addressText:
          tenant?.address_text == null ? "" : String(tenant.address_text),
      }),
      "این درخواست فقط برای تولید محتوای پنل مدیریت است و به چت عمومی مشتری ارسال نمی‌شود.",
      buildTenantContentInstructions(config, kind),
      typeof body.system === "string" && body.system.trim()
        ? `دستور اختصاصی این فرم: ${body.system.trim().slice(0, 4000)}`
        : "",
    ].filter(Boolean).join("\n");
    const result = await generateWithFallback(tenantId, [
      {
        role: "system",
        content: system,
      },
      { role: "user", content: body.prompt.trim() },
    ], { temperature: kind === "article" ? 0.35 : 0.25, maxTokens: kind === "article" ? 2200 : 1000 });
    return Response.json({
      ...result,
      content: scrubModelIdentity(result.content, config.assistantName),
    });
  } catch (error) {
    if (error instanceof AiGatewayError) {
      return Response.json(
        { error: error.message, code: error.code, attempts: error.attempts },
        { status: error.code === "ALL_PROVIDERS_FAILED" ? 502 : 400 },
      );
    }
    console.error("AI generation failed", error);
    return Response.json({ error: "تولید متن انجام نشد." }, { status: 500 });
  }
}
