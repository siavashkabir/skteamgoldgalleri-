import "server-only";

import { getDbClient } from "@/lib/db";
import { createTenantDomainCache } from "@/lib/tenant-domain-cache";

async function loadTenantSlug(host: string): Promise<string | null> {
  const database = await getDbClient();
  const result = await database.execute(
    "SELECT id, domain FROM tenants WHERE domain IS NOT NULL",
  );
  const candidates = host.startsWith("www.") ? [host, host.slice(4)] : [host];
  for (const candidate of candidates) {
    const matches = result.rows.filter((row) =>
      normalizeMappedDomain(typeof row.domain === "string" ? row.domain : "") === candidate,
    );
    if (matches.length > 1) return null;
    if (matches.length === 1) return String(matches[0].id);
  }
  return null;
}

function normalizeMappedDomain(value: string): string {
  return value.trim().toLowerCase()
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/\.$/, "");
}

const resolveCached = createTenantDomainCache(loadTenantSlug);

export async function resolveTenantDomain(
  host: string,
): Promise<string | null> {
  return resolveCached(host);
}
