import { notFound, redirect } from "next/navigation";
import { getOptionalCustomerContext } from "@/lib/admin-context";
import { getStoreBySlug } from "@/lib/storefront-data";
import { getRequestStoreSlug } from "@/lib/request-store";
import { DEFAULT_TENANT_ID } from "@/lib/storefront-types";
import CustomOrderContent from "./custom-order-content";
import { Suspense } from "react";

export const dynamic = "force-dynamic";

export default function CustomOrderPage() {
  return (
    <Suspense
      fallback={<main className="min-h-[50vh] bg-[var(--color-bg)]" aria-busy="true" />}
    >
      <CustomOrderPageContent />
    </Suspense>
  );
}

async function CustomOrderPageContent() {
  const slug = (await getRequestStoreSlug()) ?? DEFAULT_TENANT_ID;
  const store = await getStoreBySlug(slug);
  if (!store) {
    throw new Error("فروشگاه پیش‌فرض برای ثبت سفارش اختصاصی پیدا نشد.");
  }
  const customer = await getOptionalCustomerContext();
  if (!customer) {
    redirect("/login");
  }
  if (customer.tenantId !== store.id) {
    notFound();
  }

  return <CustomOrderContent returnPath="/custom-order" />;
}
