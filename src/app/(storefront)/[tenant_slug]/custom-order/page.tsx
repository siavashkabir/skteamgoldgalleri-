import { notFound, redirect } from "next/navigation";
import { getOptionalCustomerContext } from "@/lib/admin-context";
import { getStoreBySlug } from "@/lib/storefront-data";
import CustomOrderContent from "../../custom-order/custom-order-content";
import { Suspense } from "react";

export default function TenantCustomOrderPage({
  params,
}: {
  params: Promise<{ tenant_slug: string }>;
}) {
  return (
    <Suspense
      fallback={<main className="min-h-[50vh] bg-[var(--color-bg)]" aria-busy="true" />}
    >
      <TenantCustomOrderContent params={params} />
    </Suspense>
  );
}

async function TenantCustomOrderContent({
  params,
}: {
  params: Promise<{ tenant_slug: string }>;
}) {
  const { tenant_slug: slug } = await params;
  const store = await getStoreBySlug(slug);
  if (!store) notFound();

  const customer = await getOptionalCustomerContext();
  if (!customer) {
    redirect("/login");
  }
  if (customer.tenantId !== store.id) notFound();

  return <CustomOrderContent returnPath="/custom-order" />;
}
