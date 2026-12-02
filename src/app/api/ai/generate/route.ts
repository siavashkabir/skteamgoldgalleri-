import { requireTenantModule } from "@/lib/admin-context";
import { AiGatewayError, generateWithFallback } from "@/lib/ai-gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { tenantId } = await requireTenantModule("ai");
    const body = (await request.json()) as {
      prompt?: unknown;
      system?: unknown;
    };
    if (typeof body.prompt !== "string" || !body.prompt.trim()) {
      return Response.json({ error: "متن درخواست الزامی است." }, { status: 400 });
    }
    if (body.prompt.length > 12000) {
      return Response.json({ error: "متن درخواست بیش از حد طولانی است." }, { status: 413 });
    }
    const result = await generateWithFallback(tenantId, [
      {
        role: "system",
        content:
          typeof body.system === "string" && body.system.trim()
            ? body.system.trim().slice(0, 4000)
            : "متن فارسی حرفه‌ای، طبیعی و مناسب فروشگاه تولید کن. فقط متن نهایی را برگردان.",
      },
      { role: "user", content: body.prompt.trim() },
    ]);
    return Response.json(result);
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
