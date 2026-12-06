import { getSuperAdminContext } from "@/lib/admin-context";
import { findProviderDefinition, getProviderRows, listProviderModels } from "@/lib/ai-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await getSuperAdminContext();
    const body = (await request.json()) as { tenantId?: unknown; provider?: unknown };
    const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
    const provider = typeof body.provider === "string" ? body.provider.trim() : "";

    if (!tenantId) {
      return Response.json({ error: "فروشگاه مشخص نشده است." }, { status: 400 });
    }
    const definition = findProviderDefinition(provider);
    if (!definition) {
      return Response.json({ error: "سرویس‌دهندهٔ انتخاب‌شده معتبر نیست." }, { status: 400 });
    }

    const rows = await getProviderRows(tenantId);
    const row = rows.find((item) => item.provider === definition.id);
    if (!row?.apiKey) {
      return Response.json(
        { models: [], warning: `کلید ${definition.label} در پنل ذخیره نشده است.` },
        { status: 200 },
      );
    }

    try {
      const models = await listProviderModels({
        provider: definition.id,
        apiKey: row.apiKey,
        baseUrl: row.baseUrl,
      });
      return Response.json({
        models,
        warning: models.length === 0 ? `${definition.label} فهرست مدلی برنگرداند.` : "",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "دریافت مدل‌ها انجام نشد.";
      return Response.json({ models: [], warning: message }, { status: 200 });
    }
  } catch (error) {
    console.error("AI models listing failed", error);
    return Response.json({ error: "دریافت مدل‌ها انجام نشد." }, { status: 500 });
  }
}
