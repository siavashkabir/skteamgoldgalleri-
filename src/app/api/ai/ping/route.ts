import { requireTenantModule } from "@/lib/admin-context";
import {
  AiGatewayError,
  getProviderForPing,
  isAiProviderId,
  pingProvider,
  recordProviderPing,
} from "@/lib/ai-gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let tenantId = "";
  let provider = "";
  try {
    const context = await requireTenantModule("ai");
    tenantId = context.tenantId;
    const body = (await request.json()) as Record<string, unknown>;
    if (!isAiProviderId(body.provider)) {
      return Response.json({ error: "ارائه‌دهنده معتبر نیست." }, { status: 400 });
    }
    provider = body.provider;
    const candidateApiKey =
      typeof body.apiKey === "string" && body.apiKey.trim()
        ? body.apiKey.trim()
        : undefined;
    const config = await getProviderForPing(
      tenantId,
      body.provider,
      candidateApiKey,
      typeof body.baseUrl === "string" ? body.baseUrl.trim() : undefined,
      typeof body.model === "string" ? body.model.trim() : undefined,
    );
    const result = await pingProvider(config);
    await recordProviderPing(tenantId, body.provider, true, null);
    return Response.json(result);
  } catch (error) {
    const message =
      error instanceof Error ? error.message.slice(0, 300) : "خطای نامشخص";
    if (tenantId && isAiProviderId(provider)) {
      await recordProviderPing(tenantId, provider, false, message).catch(
        () => undefined,
      );
    }
    const status = error instanceof AiGatewayError ? 400 : 502;
    return Response.json({ error: message, ok: false }, { status });
  }
}
