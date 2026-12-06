import { getSuperAdminContext } from "@/lib/admin-context";
import {
  AI_PROVIDERS,
  AI_SECTIONS,
  findProviderDefinition,
  getProviderRows,
  getSectionSettings,
  isSectionId,
  upsertSectionSetting,
} from "@/lib/ai-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function readTenantId(request: Request): string {
  return new URL(request.url).searchParams.get("tenantId")?.trim() ?? "";
}

export async function GET(request: Request) {
  try {
    await getSuperAdminContext();
    const tenantId = readTenantId(request);
    if (!tenantId) {
      return Response.json({ error: "فروشگاه مشخص نشده است." }, { status: 400 });
    }

    const [rows, settings] = await Promise.all([
      getProviderRows(tenantId),
      getSectionSettings(tenantId),
    ]);

    return Response.json({
      sections: AI_SECTIONS,
      settings,
      providers: AI_PROVIDERS.map((definition) => {
        const row = rows.find((item) => item.provider === definition.id);
        return {
          id: definition.id,
          label: definition.label,
          model: row?.model || definition.defaultModel,
          enabled: row?.enabled ?? false,
          hasKey: Boolean(row?.apiKey),
        };
      }),
    });
  } catch (error) {
    console.error("AI sections read failed", error);
    return Response.json({ error: "خواندن تنظیمات هوش مصنوعی انجام نشد." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await getSuperAdminContext();
    const body = (await request.json()) as {
      tenantId?: unknown;
      section?: unknown;
      provider?: unknown;
      model?: unknown;
    };

    const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
    const section = typeof body.section === "string" ? body.section.trim() : "";
    const provider = typeof body.provider === "string" ? body.provider.trim() : "";
    const model = typeof body.model === "string" ? body.model.trim() : "";

    if (!tenantId) {
      return Response.json({ error: "فروشگاه مشخص نشده است." }, { status: 400 });
    }
    if (!isSectionId(section)) {
      return Response.json({ error: "بخش انتخاب‌شده معتبر نیست." }, { status: 400 });
    }
    const definition = findProviderDefinition(provider);
    if (!definition) {
      return Response.json({ error: "سرویس‌دهندهٔ انتخاب‌شده معتبر نیست." }, { status: 400 });
    }
    if (!model) {
      return Response.json({ error: "مدل انتخاب نشده است." }, { status: 400 });
    }

    await upsertSectionSetting({ tenantId, section, provider: definition.id, model });
    return Response.json({ success: true });
  } catch (error) {
    console.error("AI sections write failed", error);
    return Response.json({ error: "ذخیرهٔ مدل بخش انجام نشد." }, { status: 500 });
  }
}
