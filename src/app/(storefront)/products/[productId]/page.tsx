import { getRequestStoreSlug } from "@/lib/request-store";
import { DEFAULT_TENANT_ID } from "@/lib/storefront-types";
import ProductDetailsPage, { generateMetadata as generateProductMetadata } from "../../[tenant_slug]/products/[productId]/page";

async function productParams(params: Promise<{ productId: string }>) {
  const { productId } = await params;
  return { tenant_slug: (await getRequestStoreSlug()) ?? DEFAULT_TENANT_ID, productId };
}

export async function generateMetadata({ params }: { params: Promise<{ productId: string }> }) {
  return generateProductMetadata({
    params: productParams(params),
    pathPrefix: "",
  });
}

export default async function ProductPage({ params }: { params: Promise<{ productId: string }> }) {
  return <ProductDetailsPage params={productParams(params)} searchParams={Promise.resolve({})} />;
}
