import { notFound } from "next/navigation";
import { getStoreBySlug, getStorefrontCategories, getCurrentPreviewToken, getPreviewRecord } from "@/lib/storefront-data";
import StorefrontFrame from "../storefront-frame";
import { db } from "@/lib/db";
import { randomUUID } from "node:crypto";

export default async function TenantStorefrontLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ tenant_slug: string }>;
}) {
  const { tenant_slug: slug } = await params;
  const store = await getStoreBySlug(slug);
  if (!store) {
    notFound();
  }
  const previewToken = await getCurrentPreviewToken();
  const previewRecord = previewToken ? await getPreviewRecord(previewToken) : null;
  const isPreview = Boolean(previewRecord && previewRecord.tenantId === store.id);

  const categories = await getStorefrontCategories(store.id);
  await db.execute({
    sql:"INSERT INTO page_views (id, tenant_id, path) VALUES (?, ?, ?)",
    args:[randomUUID(), store.id, "/"],
  }).catch(() => undefined);
  return <StorefrontFrame categories={categories} store={store} isPreview={isPreview}>{children}</StorefrontFrame>;
}
