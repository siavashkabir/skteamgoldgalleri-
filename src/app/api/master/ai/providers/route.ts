import { getSuperAdminContext } from "@/lib/admin-context";
import { findProviderDefinition, getProviderRows, listProviderModels } from "@/lib/ai-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ProviderEntry = { provider: string; model: string };

/**
 * Returns the providers that the tenant already configured and, on
 * `forceRefresh`, refreshes each model from the provider's own model list. When
 * the stored model disappeared from the provider, the first listed model is
 * used instead.
 */
export async function POST(request: Request) {
  try {
    await getSuperAdminContext();
    const body = (await request.json()) as { tenantId?: unknown; forceRefresh?: unknown };
    const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
    if (!tenantId) {
      return Response.json({ error: "فروشگاه مشخص نشده است." }, { status: 400 });
    }

    const rows = await getProviderRows(tenantId);
    if (rows.length === 0) {
      return Response.json(
        { providers: [], error: "برای این فروشگاه هیچ سرویس‌دهنده‌ای ثبت نشده است." },
        { status: 200 },
      );
    }

    const providers: ProviderEntry[] = [];
    const warnings: string[] = [];

    for (const row of rows) {
      const definition = findProviderDefinition(row.provider);
      if (!definition) continue;
      const fallbackModel = row.model || definition.defaultModel;

      if (body.forceRefresh !== true || !row.apiKey) {
        providers.push({ provider: row.provider, model: fallbackModel });
        continue;
      }

      try {
        const models = await listProviderModels({
          provider: row.provider,
          apiKey: row.apiKey,
          baseUrl: row.baseUrl,
        });
        const ids = models.map((model) => model.id);
        const nextModel = ids.includes(fallbackModel) ? fallbackModel : ids[0] ?? fallbackModel;
        providers.push({ provider: row.provider, model: nextModel });
      } catch (error) {
        warnings.push(
          `${definition.label}: ${error instanceof Error ? error.message : "بروزرسانی مدل انجام نشد."}`,
        );
        providers.push({ provider: row.provider, model: fallbackModel });
      }
    }

    return Response.json({ providers, warning: warnings.join(" | ") });
  } catch (error) {
    console.error("AI provider refresh failed", error);
    return Response.json({ error: "بروزرسانی مدل‌ها انجام نشد." }, { status: 500 });
  }
}
