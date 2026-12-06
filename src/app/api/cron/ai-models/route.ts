import { DEFAULT_TENANT_ID } from "@/lib/storefront-types";
import { syncModelCatalog } from "@/lib/ai-studio/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Cloudflare Cron Trigger endpoint for the 8-hour catalog refresh.
 * Add to wrangler.jsonc: "triggers": { "crons": ["0 0/8 * * *"] } and either
 * set CRON_SECRET on the Worker or leave it unset for a scheduled call.
 */
export async function GET(request: Request) {
  const secret = (process.env.CRON_SECRET ?? "").trim();
  if (secret) {
    const header =
      request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
      new URL(request.url).searchParams.get("secret") ??
      "";
    if (header !== secret) {
      return Response.json({ error: "unauthorized" }, { status: 401 });
    }
  }

  const result = await syncModelCatalog(DEFAULT_TENANT_ID);
  return Response.json({
    ok: true,
    models: result.models.length,
    errors: result.errors,
    syncedAt: new Date().toISOString(),
  });
}
