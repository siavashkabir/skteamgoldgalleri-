import "server-only";

import { headers } from "next/headers";
import { getStoreSlugByDomain } from "@/lib/storefront-data";

export async function getRequestStoreSlug(): Promise<string | null> {
  const host = (await headers()).get("host")?.split(":")[0] ?? "";
  return getStoreSlugByDomain(host);
}
