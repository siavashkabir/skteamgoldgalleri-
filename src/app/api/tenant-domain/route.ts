import { getStoreSlugByDomain } from "@/lib/storefront-data";
import { isValidTenantDomain, normalizeTenantHost } from "@/lib/tenant-domain";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const host = normalizeTenantHost(
    new URL(request.url).searchParams.get("host") ?? "",
  );
  if (!isValidTenantDomain(host)) {
    return Response.json({ slug: null }, { status: 400 });
  }
  const slug = await getStoreSlugByDomain(host);
  return Response.json(
    { slug },
    { headers: { "Cache-Control": "public, max-age=300, s-maxage=300" } },
  );
}
