import { requireTenantModule } from "@/lib/admin-context";
import { scrubModelIdentity } from "@/lib/ai-identity";
import {
  AiGatewayError,
  generateWithFallback,
  type ChatContentPart,
  type ChatMessage,
} from "@/lib/ai-gateway";
import { db } from "@/lib/db";
import {
  parseTenantAiConfig,
  tenantAiAllows,
  type TenantAiCapability,
} from "@/lib/tenant-ai";
import {
  buildTenantAiInstructions,
  buildTenantContentInstructions,
  buildTenantMediaInstructions,
} from "@/lib/tenant-ai-prompts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PROMPT_LENGTH = 12000;
const MAX_IMAGE_CHARS = 1_600_000;
const imageDataUrlPattern = /^data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/;

type StudioAction = "text" | "image" | "video";
type StudioKind = "product" | "article" | "reel" | "general";

const kindCapability: Record<StudioKind, TenantAiCapability> = {
  product: "products",
  article: "articles",
  reel: "reels",
  general: "general_info",
};

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) {
      return Response.json({ error: "درخواست بین‌دامنه‌ای مجاز نیست." }, { status: 403 });
    }
    const { tenantId } = await requireTenantModule("ai");
    const body = (await request.json()) as Record<string, unknown>;
    const action: StudioAction =
      body.action === "image" || body.action === "video" ? body.action : "text";
    const kind: StudioKind =
      body.kind === "product" || body.kind === "article" || body.kind === "reel"
        ? body.kind
        : "general";
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
    const image = typeof body.image === "string" ? body.image : "";
    if (prompt.length > MAX_PROMPT_LENGTH) {
      return Response.json({ error: "متن درخواست بیش از حد طولانی است." }, { status: 413 });
    }
    if (action === "text" && !prompt) {
      return Response.json({ error: "متن درخواست الزامی است." }, { status: 400 });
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

    const requiredCapabilities: TenantAiCapability[] =
      action === "image"
        ? ["image_edit"]
        : action === "video"
          ? ["video_edit"]
          : ["content_text", kindCapability[kind]];
    const missing = requiredCapabilities.find(
      (capability) => !tenantAiAllows(config, capability),
    );
    if (missing) {
      return Response.json(
        { error: "این قابلیت هوش مصنوعی برای فروشگاه شما در پنل مدیریت مادر خاموش است." },
        { status: 403 },
      );
    }

    const business = {
      name: String(tenant?.name ?? "فروشگاه"),
      description: tenant?.description == null ? "" : String(tenant.description),
      businessType:
        tenant?.business_type == null ? "" : String(tenant.business_type),
      addressText: tenant?.address_text == null ? "" : String(tenant.address_text),
    };
    const system =
      action === "text"
        ? [
            buildTenantAiInstructions(config, business),
            "این درخواست فقط برای تولید محتوای پنل مدیریت است و به چت عمومی مشتری ارسال نمی‌شود.",
            buildTenantContentInstructions(config, kind),
          ]
            .filter(Boolean)
            .join("\n")
        : [
            buildTenantAiInstructions(config, business),
            buildTenantMediaInstructions(config, action),
            action === "video"
              ? "کاربر یک ویدیو در پنل آپلود کرده است؛ تصویر پیوست، یک فریم نمونه از همان ویدیو است. فقط بر همین فریم و توضیح کاربر تکیه کن و ادعای دیدن کل ویدیو یا صدا را نکن."
              : "تصویر پیوست را بررسی کن و فقط بر چیزهایی که دیده می‌شود تکیه کن.",
          ]
            .filter(Boolean)
            .join("\n");

    const hasImage = Boolean(image);
    if (hasImage && (!imageDataUrlPattern.test(image) || image.length > MAX_IMAGE_CHARS)) {
      return Response.json(
        { error: "تصویر ارسالی معتبر یا به‌اندازهٔ کافی سبک نیست؛ دوباره تلاش کنید." },
        { status: 413 },
      );
    }

    const userParts: ChatContentPart[] = [
      {
        type: "text",
        text:
          prompt ||
          (action === "image"
            ? "این تصویر را برای استفاده در فروشگاه بررسی کن."
            : "برای این ویدیو سناریو، کاور و کپشن پیشنهاد بده."),
      },
    ];
    if (hasImage) {
      userParts.push({ type: "image_url", image_url: { url: image } });
    }
    const messages: ChatMessage[] = [
      { role: "system", content: system },
      { role: "user", content: hasImage ? userParts : (prompt || system) },
    ];

    const maxTokens = action === "text" && kind === "article" ? 2200 : 1100;
    let imageSkipped = false;
    let result;
    try {
      result = await generateWithFallback(tenantId, messages, {
        temperature: kind === "article" || action !== "text" ? 0.35 : 0.25,
        maxTokens,
      });
    } catch (error) {
      if (!hasImage) throw error;
      imageSkipped = true;
      result = await generateWithFallback(
        tenantId,
        [
          { role: "system", content: system },
          {
            role: "user",
            content: `${prompt || "برای این محتوا پیشنهاد بده."}\n(مدل فعال امکان دیدن تصویر را ندارد؛ راهنمای عمومی و چک‌لیست بده و از کاربر بخواه توضیح کوتاهی از محتوا بنویسد.)`,
          },
        ],
        { temperature: 0.3, maxTokens },
      );
    }

    return Response.json({
      content: scrubModelIdentity(result.content, config.assistantName),
      provider: result.provider,
      model: result.model,
      imageSkipped,
    });
  } catch (error) {
    if (error instanceof AiGatewayError) {
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.code === "ALL_PROVIDERS_FAILED" ? 502 : 503 },
      );
    }
    console.error("AI studio request failed", error);
    return Response.json({ error: "تولید محتوا انجام نشد." }, { status: 500 });
  }
}
