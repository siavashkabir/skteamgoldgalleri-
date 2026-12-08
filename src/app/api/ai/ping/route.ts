import { getTenantAdminContext, type TenantAdminContext } from "@/lib/admin-context";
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
  let context: TenantAdminContext;
  try {
    context = await getTenantAdminContext();
  } catch {
    return Response.json(
      { error: "برای آزمون اتصال باید مدیر فروشگاه وارد شده باشد." },
      { status: 403 },
    );
  }
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  if (!isAiProviderId(body.provider)) {
    return Response.json({ error: "ارائه‌دهنده انتخاب‌شده معتبر نیست." }, { status: 400 });
  }
  const provider = body.provider;
  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
  const baseUrl = typeof body.baseUrl === "string" ? body.baseUrl.trim() : "";
  const model = typeof body.model === "string" ? body.model.trim() : "";
  try {
    const config = await getProviderForPing(
      context.tenantId,
      provider,
      apiKey || undefined,
      baseUrl || undefined,
      model || undefined,
    );
    const result = await pingProvider(config);
    await recordProviderPing(context.tenantId, provider, true, null).catch(() => undefined);
    return Response.json(result);
  } catch (error) {
    const message =
      error instanceof AiGatewayError
        ? error.message
        : error instanceof Error
          ? error.message
          : "آزمون اتصال ناموفق بود.";
    await recordProviderPing(context.tenantId, provider, false, message).catch(() => undefined);
    return Response.json({ error: message }, { status: 400 });
  }
}
