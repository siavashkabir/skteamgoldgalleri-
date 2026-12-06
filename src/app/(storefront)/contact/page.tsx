import { getStoreBySlug } from "@/lib/storefront-data";
import { getRequestStoreSlug } from "@/lib/request-store";
import { DEFAULT_TENANT_ID } from "@/lib/storefront-types";
import ContactContent from "./contact-content";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const slug = (await getRequestStoreSlug()) ?? DEFAULT_TENANT_ID;
  const store = await getStoreBySlug(slug);
  if (!store) {
    throw new Error("فروشگاه پیش‌فرض برای نمایش اطلاعات تماس پیدا نشد.");
  }
  return <ContactContent store={store} />;
}
