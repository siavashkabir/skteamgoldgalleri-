import CartContent from "./cart-content";
import { getRequestStoreSlug } from "@/lib/request-store";
import { getStoreBySlug } from "@/lib/storefront-data";

export const dynamic = "force-dynamic";

export default async function CartPage() {
  const slug = await getRequestStoreSlug();
  const store = slug ? await getStoreBySlug(slug) : null;
  const domainSlug = store?.domain ? store.slug : undefined;
  return <CartContent domainSlug={domainSlug} />;
}
