import type { MetadataRoute } from "next";
import { getRequestStoreSlug } from "@/lib/request-store";
import { getStoreBySlug } from "@/lib/storefront-data";
import { storefrontOrigin } from "@/lib/storefront-seo";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const slug = await getRequestStoreSlug();
  const store = slug ? await getStoreBySlug(slug) : null;
  const origin = store ? storefrontOrigin(store) : null;
  if (!store || !origin) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/master-admin", "/api/"] },
    ...(store.status !== "suspended" ? { sitemap: `${origin}/sitemap.xml` } : {}),
  };
}
