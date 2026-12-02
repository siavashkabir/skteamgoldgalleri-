import { requireTenantModule } from "@/lib/admin-context";
import {
  AiGatewayError,
  isAiProviderId,
  listTenantProviders,
  saveTenantProvider,
} from "@/lib/ai-gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { tenantId } = await requireTenantModule("ai");
    return Response.json({ providers: await listTenantProviders(tenantId) });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const { tenantId } = await requireTenantModule("ai");
    const body = (await request.json()) as Record<string, unknown>;
    if (!isAiProviderId(body.provider)) {
      return Response.json({ error: "ارائه‌دهنده معتبر نیست." }, { status: 400 });
    }
    const baseUrl = text(body.baseUrl);
    const model = text(body.model);
    const apiKey = text(body.apiKey);
    let parsedBaseUrl: URL;
    try {
      parsedBaseUrl = new URL(baseUrl);
    } catch {
      return Response.json({ error: "نشانی API معتبر نیست." }, { status: 400 });
    }
    if (parsedBaseUrl.protocol !== "https:" || !model) {
      return Response.json(
        { error: "نشانی API یا مدل معتبر نیست." },
        { status: 400 },
      );
    }
    if (apiKey.length > 1000 || model.length > 200) {
      return Response.json({ error: "مقدار ورودی بیش از حد مجاز است." }, { status: 400 });
    }
    const existing = (await listTenantProviders(tenantId)).find(
      (provider) => provider.id === body.provider,
    );
    if (body.enabled === true && !apiKey && !existing?.hasKey) {
      return Response.json(
        { error: "برای فعال‌سازی ارائه‌دهنده، کلید API لازم است." },
        { status: 400 },
      );
    }
    await saveTenantProvider(tenantId, {
      provider: body.provider,
      apiKey,
      baseUrl: parsedBaseUrl.toString().replace(/\/+$/, ""),
      model,
      priority: clampInteger(body.priority, 0, 999),
      enabled: body.enabled === true,
    });
    return Response.json({ ok: true, providers: await listTenantProviders(tenantId) });
  } catch (error) {
    return apiError(error);
  }
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function clampInteger(value: unknown, min: number, max: number) {
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number)
    ? Math.min(max, Math.max(min, Math.trunc(number)))
    : min;
}

function apiError(error: unknown) {
  if (error instanceof AiGatewayError) {
    return Response.json({ error: error.message }, { status: 400 });
  }
  console.error("AI provider request failed", error);
  return Response.json({ error: "عملیات انجام نشد." }, { status: 500 });
}
