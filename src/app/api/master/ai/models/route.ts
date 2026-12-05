import { getSuperAdminContext } from "@/lib/admin-context";
import { isAiProviderId } from "@/lib/ai-gateway";
import { listProviderModels } from "@/lib/ai-sections";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * فهرست داینامیک مدل‌های یک ارائه‌دهنده برای پنل مرکزی.
 * فقط مدیر ارشد می‌تواند این فهرست را ببیند؛ پنل فروشگاه دسترسی ندارد.
 */
export async function POST(request: Request) {
  try {
    await getSuperAdminContext();
    const body = (await request.json()) as { tenantId?: unknown; provider?: unknown };
    const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
    if (!tenantId) {
      return Response.json({ error: "شناسه فروشگاه الزامی است." }, { status: 400 });
    }
    if (!isAiProviderId(body.provider)) {
      return Response.json({ error: "ارائه‌دهنده نامعتبر است." }, { status: 400 });
    }

    const result = await listProviderModels(tenantId, body.provider);
    return Response.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Model listing failed", error);
    return Response.json({ error: "دریافت فهرست مدل‌ها انجام نشد." }, { status: 500 });
  }
}
