import type { ReactNode } from "react";
import TenantFont from "@/components/tenant-font";
import { getStoreBySlug, getStorefrontCategories, getCurrentPreviewToken, getPreviewRecord } from "@/lib/storefront-data";
import { getRequestStoreSlug } from "@/lib/request-store";
import { DEFAULT_TENANT_ID } from "@/lib/storefront-types";
import StorefrontFrame from "./storefront-frame";

export default async function StorefrontDefaultLayout({
  children,
}: {
  children: ReactNode;
}) {
  const slug = (await getRequestStoreSlug()) ?? DEFAULT_TENANT_ID;
  const store = await getStoreBySlug(slug);
  if (!store) {
    throw new Error("فروشگاه پیش‌فرض برای نمایش ویترین پیدا نشد.");
  }
  const previewToken = await getCurrentPreviewToken();
  const previewRecord = previewToken ? await getPreviewRecord(previewToken) : null;
  const isPreview = Boolean(previewRecord && previewRecord.tenantId === store.id);

  const categories = await getStorefrontCategories(store.id);
  return (
    <>
      <TenantFont tenantId={store.id} />
      <StorefrontFrame categories={categories} store={store} isPreview={isPreview}>
        {children}
      </StorefrontFrame>
    </>
  );
}
