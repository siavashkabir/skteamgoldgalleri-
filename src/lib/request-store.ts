import "server-only";

import { headers } from "next/headers";
import { getStoreSlugByDomain } from "@/lib/storefront-data";

export async function getRequestStoreSlug(): Promise<string | null> {
  const requestHeaders = await headers();
  const rewrittenSlug = requestHeaders.get("x-tenant-slug");
  if (rewrittenSlug) return rewrittenSlug;
  const host =
    requestHeaders.get("host")?.split(":")[0] ||
    requestHeaders.get("x-forwarded-host")?.split(",")[0]?.split(":")[0] ||
    "";
  return getStoreSlugByDomain(host);
}
