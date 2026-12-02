import "server-only";

import { headers } from "next/headers";
import { getStoreSlugByDomain } from "@/lib/storefront-data";

export async function getRequestStoreSlug(): Promise<string | null> {
  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-tenant-domain-host")?.split(":")[0] ||
    requestHeaders.get("host")?.split(":")[0] ||
    requestHeaders.get("x-forwarded-host")?.split(",")[0]?.split(":")[0] ||
    "";
  return getStoreSlugByDomain(host);
}
