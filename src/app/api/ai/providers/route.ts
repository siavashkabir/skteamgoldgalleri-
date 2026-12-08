import { getTenantAdminContext } from "@/lib/admin-context";
import {
  isAiProviderId,
  listTenantProviders,
  saveTenantProvider,
} from "@/lib/ai-gateway";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function denied() {
  return Response.json(
    { error: "برای تنظیم کلید هوش مصنوعی باید مدیر فروشگاه وارد شده باشد." },
    { status: 403 },
  );
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function GET() {
  try {
    const context = await getTenantAdminContext();
    return Response.json({
      providers: await listTenantProviders(context.tenantId),
    });
  } catch {
    return denied();
  }
}

export async function PATCH(request: Request) {
  try {
    const context = await getTenantAdminContext();
    const body = (await request.json()) as Record<string, unknown>;
    if (!isAiProviderId(body.provider)) {
      return Response.json({ error: "ارائه‌دهنده انتخاب‌شده معتبر نیست." }, { status: 400 });
    }
    const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : "";
    const baseUrl = typeof body.baseUrl === "string" ? body.baseUrl.trim() : "";
    const model = typeof body.model === "string" ? body.model.trim() : "";
    const priority = Number(body.priority);
    const enabled = body.enabled === true;
    if (apiKey.length > 500) {
      return Response.json({ error: "کلید API بیش از حد طولانی است." }, { status: 400 });
    }
    if (!baseUrl || baseUrl.length > 300 || !isHttpUrl(baseUrl)) {
      return Response.json({ error: "نشانی OpenAI-compatible معتبر نیست." }, { status: 400 });
    }
    if (!model || model.length > 200) {
      return Response.json({ error: "نام مدل معتبر نیست." }, { status: 400 });
    }
    if (!Number.isInteger(priority) || priority < 0 || priority > 999) {
      return Response.json({ error: "اولویت باید عددی بین ۰ تا ۹۹۹ باشد." }, { status: 400 });
    }
    await saveTenantProvider(context.tenantId, {
      provider: body.provider,
      apiKey: apiKey || undefined,
      baseUrl,
      model,
      priority,
      enabled,
    });
    return Response.json({
      providers: await listTenantProviders(context.tenantId),
    });
  } catch {
    return denied();
  }
}
