import type { MetadataRoute } from "next";
import { getRequestStoreSlug } from "@/lib/request-store";
import { getStoreBySlug, getStorefrontCatalog } from "@/lib/storefront-data";
import { storefrontOrigin } from "@/lib/storefront-seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const slug = await getRequestStoreSlug();
  const store = slug ? await getStoreBySlug(slug) : null;
  const origin = store ? storefrontOrigin(store) : null;
  if (!store || !origin || store.status === "suspended") return [];
  const entries: MetadataRoute.Sitemap = [
    { url: `${origin}/` },
    { url: `${origin}/contact` },
  ];
  if (store.enabledModules.includes("ecommerce")) {
    const { products } = await getStorefrontCatalog(store.id);
    entries.push(...products.map((product) => ({
      url: `${origin}/products/${encodeURIComponent(product.id)}`,
    })));
  }
  return entries;
}
