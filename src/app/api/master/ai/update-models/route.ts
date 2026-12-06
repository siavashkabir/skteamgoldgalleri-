import { getSuperAdminContext } from "@/lib/admin-context";
import { findProviderDefinition, upsertProviderRow } from "@/lib/ai-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await getSuperAdminContext();
    const body = (await request.json()) as {
      tenantId?: unknown;
      models?: unknown;
    };

    const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
    if (!tenantId) {
      return Response.json({ error: "فروشگاه مشخص نشده است." }, { status: 400 });
    }
    if (!Array.isArray(body.models)) {
      return Response.json({ error: "فرمت مدل‌ها معتبر نیست." }, { status: 400 });
    }

    let updatedCount = 0;
    for (const raw of body.models) {
      if (!raw || typeof raw !== "object") continue;
      const item = raw as Record<string, unknown>;
      const provider = typeof item.provider === "string" ? item.provider.trim() : "";
      const model = typeof item.model === "string" ? item.model.trim() : "";
      if (!provider || !model) continue;
      const definition = findProviderDefinition(provider);
      if (!definition) continue;

      await upsertProviderRow({
        tenantId,
        provider: definition.id,
        model,
        enabled: true,
      });
      updatedCount++;
    }

    return Response.json({ success: true, updatedCount });
  } catch (error) {
    console.error("Update models error", error);
    return Response.json({ error: "آپدیت مدل‌ها انجام نشد." }, { status: 500 });
  }
}
