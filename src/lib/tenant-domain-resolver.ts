import "server-only";

import { getDbClient } from "@/lib/db";
import { normalizeTenantHost } from "@/lib/tenant-domain";
import { createTenantDomainCache } from "@/lib/tenant-domain-cache";

async function loadTenantSlug(host: string): Promise<string | null> {
  const database = await getDbClient();
  const result = await database.execute(
    "SELECT id, domain FROM tenants WHERE domain IS NOT NULL",
  );
  const matches = result.rows.filter((row) => {
    const domain = typeof row.domain === "string" ? row.domain : "";
    return normalizeTenantHost(domain) === host;
  });
  return matches.length === 1 ? String(matches[0].id) : null;
}

const resolveCached = createTenantDomainCache(loadTenantSlug);

export async function resolveTenantDomain(
  host: string,
): Promise<string | null> {
  return resolveCached(host);
}
