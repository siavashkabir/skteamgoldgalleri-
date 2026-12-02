import { notFound } from "next/navigation";
import { getRequestStoreSlug } from "@/lib/request-store";
import TenantArticlePage from "../../[tenant_slug]/articles/[slug]/page";

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const storeSlug = await getRequestStoreSlug();
  const { slug } = await params;
  if (!storeSlug) notFound();
  return (
    <TenantArticlePage
      params={Promise.resolve({ tenant_slug: storeSlug, slug })}
      searchParams={Promise.resolve({})}
    />
  );
}
