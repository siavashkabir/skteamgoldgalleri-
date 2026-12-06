import { getSuperAdminContext } from "@/lib/admin-context";
import { getPersona, parsePersonaMode, upsertPersona } from "@/lib/ai-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    await getSuperAdminContext();
    const tenantId = new URL(request.url).searchParams.get("tenantId")?.trim() ?? "";
    if (!tenantId) {
      return Response.json({ error: "فروشگاه مشخص نشده است." }, { status: 400 });
    }
    return Response.json({ persona: await getPersona(tenantId) });
  } catch (error) {
    console.error("AI persona read failed", error);
    return Response.json({ error: "خواندن تنظیمات شخصیت انجام نشد." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await getSuperAdminContext();
    const body = (await request.json()) as {
      tenantId?: unknown;
      mode?: unknown;
      allowedTopics?: unknown;
      customPrompt?: unknown;
    };

    const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
    if (!tenantId) {
      return Response.json({ error: "فروشگاه مشخص نشده است." }, { status: 400 });
    }

    await upsertPersona({
      tenantId,
      mode: parsePersonaMode(body.mode),
      allowedTopics: typeof body.allowedTopics === "string" ? body.allowedTopics.slice(0, 4000) : "",
      customPrompt: typeof body.customPrompt === "string" ? body.customPrompt.slice(0, 4000) : "",
    });

    return Response.json({ success: true });
  } catch (error) {
    console.error("AI persona write failed", error);
    return Response.json({ error: "ذخیرهٔ تنظیمات شخصیت انجام نشد." }, { status: 500 });
  }
}
