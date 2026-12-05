import { getSuperAdminContext } from "@/lib/admin-context";
import { isAiProviderId, listTenantProviders } from "@/lib/ai-gateway";
import {
  AI_SECTION_HINTS,
  AI_SECTION_IDS,
  AI_SECTION_LABELS,
  isAiSectionId,
  listSectionModels,
  saveSectionModel,
} from "@/lib/ai-sections";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * تنظیمات «مدل ارشد هر بخش».
 * خواندن و نوشتن فقط از پنل مرکزی؛ پنل فروشگاه این تنظیمات را تغییر نمی‌دهد.
 */
export async function GET(request: Request) {
  try {
    await getSuperAdminContext();
    const tenantId = new URL(request.url).searchParams.get("tenantId")?.trim() ?? "";
    if (!tenantId) {
      return Response.json({ error: "شناسه فروشگاه الزامی است." }, { status: 400 });
    }

    const [settings, providers] = await Promise.all([
      listSectionModels(tenantId),
      listTenantProviders(tenantId),
    ]);

    return Response.json(
      {
        sections: AI_SECTION_IDS.map((id) => ({
          id,
          label: AI_SECTION_LABELS[id],
          hint: AI_SECTION_HINTS[id],
        })),
        settings,
        providers: providers.map((provider) => ({
          id: provider.id,
          label: provider.label,
          model: provider.model,
          enabled: provider.enabled,
          hasKey: provider.hasKey,
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Section settings read failed", error);
    return Response.json({ error: "خواندن تنظیمات بخش‌ها انجام نشد." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await getSuperAdminContext();
    const body = (await request.json()) as Record<string, unknown>;
    const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
    if (!tenantId) {
      return Response.json({ error: "شناسه فروشگاه الزامی است." }, { status: 400 });
    }
    if (!isAiSectionId(body.section)) {
      return Response.json({ error: "بخش نامعتبر است." }, { status: 400 });
    }
    if (!isAiProviderId(body.provider)) {
      return Response.json({ error: "ارائه‌دهنده نامعتبر است." }, { status: 400 });
    }
    const model = typeof body.model === "string" ? body.model.trim() : "";
    if (!model || model.length > 160) {
      return Response.json({ error: "نام مدل معتبر نیست." }, { status: 400 });
    }

    await saveSectionModel({ tenantId, section: body.section, provider: body.provider, model });
    return Response.json({ ok: true, section: body.section, provider: body.provider, model });
  } catch (error) {
    console.error("Section settings save failed", error);
    return Response.json({ error: "ذخیرهٔ تنظیمات بخش انجام نشد." }, { status: 500 });
  }
}
