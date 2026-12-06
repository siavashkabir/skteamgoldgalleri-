import { notFound } from "next/navigation";
import { getRequestStoreSlug } from "@/lib/request-store";
import TenantReelsPage from "../[tenant_slug]/reels/page";

export default async function ReelsPage() {
  const slug = await getRequestStoreSlug();
  if (!slug) notFound();
  return (
    <TenantReelsPage
      params={Promise.resolve({ tenant_slug: slug })}
      searchParams={Promise.resolve({})}
    />
  );
}
