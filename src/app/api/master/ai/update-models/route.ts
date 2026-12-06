import { getSuperAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await getSuperAdminContext();
    const body = (await request.json()) as {
      tenantId: string;
      models: Array<{ provider: string; model: string }>;
    };

    const tenantId = body.tenantId;
    const models = body.models;

    if (!tenantId) {
      return Response.json({ error: "فروشگاه مشخص نشده است." }, { status: 400 });
    }

    if (!models || !Array.isArray(models)) {
      return Response.json({ error: "فرمت مدل‌ها معتبر نیست." }, { status: 400 });
    }

    for (const model of models) {
      await db.execute({
        sql: `
          INSERT INTO ai_providers (tenant_id, provider, model, enabled, base_url, priority, updated_at)
          VALUES (?, ?, ?, 1, '', 0, CURRENT_TIMESTAMP)
          ON CONFLICT (tenant_id, provider)
          DO UPDATE SET model = ?, enabled = 1, updated_at = CURRENT_TIMESTAMP
        `,
        args: [tenantId, model.provider, model.model, model.model],
      });
    }

    return Response.json({ success: true, updatedCount: models.length });
  } catch (error: any) {
    console.error("Update models error:", error);
    return Response.json({ error: error.message ?? "خطا در آپدیت مدل‌ها" }, { status: 500 });
  }
}
