import "server-only";

import { getProviderRows, listProviderModels } from "@/lib/ai-store";
import { STUDIO_MODELS, type ModelOption } from "./catalog";
import { replaceCatalog, saveStudioSettings } from "./store";

/**
 * Refreshes the model catalog for the specialist pickers. Runs on demand, on the
 * configured 8-hour interval and from the cron route. Without provider keys it
 * keeps the offline list.
 */
export async function syncModelCatalog(tenantId: string): Promise<{
  models: ModelOption[];
  errors: string[];
}> {
  const collected = new Map<string, ModelOption>();
  for (const model of STUDIO_MODELS) collected.set(model.id, model);

  const errors: string[] = [];
  let rows: Awaited<ReturnType<typeof getProviderRows>> = [];
  try {
    rows = await getProviderRows(tenantId);
  } catch (error) {
    errors.push(error instanceof Error ? error.message : "خواندن سرویس‌دهنده‌ها ناموفق بود.");
  }

  for (const row of rows.slice(0, 3)) {
    if (!row.enabled || !row.apiKey) continue;
    try {
      const models = await listProviderModels({
        provider: row.provider,
        apiKey: row.apiKey,
        baseUrl: row.baseUrl,
      });
      for (const model of models.slice(0, 80)) {
        if (!model.id || collected.has(model.id)) continue;
        collected.set(model.id, {
          id: model.id,
          label: model.label || model.id,
          provider: row.provider,
          tier: /(free|mini|flash|lite|small|instant|8b|7b)/i.test(model.id) ? "free" : "paid",
        });
      }
    } catch (error) {
      errors.push(`${row.provider}: ${error instanceof Error ? error.message : "ناموفق"}`);
    }
  }

  const models = [...collected.values()];
  try {
    await replaceCatalog(models);
    await saveStudioSettings({ lastCatalogSync: new Date().toISOString() });
  } catch (error) {
    errors.push(error instanceof Error ? error.message : "ذخیرهٔ فهرست مدل‌ها ناموفق بود.");
  }

  return { models, errors };
}
