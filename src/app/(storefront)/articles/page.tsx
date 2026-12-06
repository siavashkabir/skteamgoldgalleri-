import { notFound } from "next/navigation";
import { getRequestStoreSlug } from "@/lib/request-store";
import TenantArticlesPage from "../[tenant_slug]/articles/page";

export default async function ArticlesPage() {
  const slug = await getRequestStoreSlug();
  if (!slug) notFound();
  return (
    <TenantArticlesPage
      params={Promise.resolve({ tenant_slug: slug })}
      searchParams={Promise.resolve({})}
    />
  );
}
