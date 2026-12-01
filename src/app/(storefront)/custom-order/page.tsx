import { redirect } from "next/navigation";
import { getOptionalCustomerContext } from "@/lib/admin-context";
import { getStoreBySlug } from "@/lib/storefront-data";
import { getRequestStoreSlug } from "@/lib/request-store";
import { DEFAULT_TENANT_ID } from "@/lib/storefront-types";
import CustomOrderContent from "./custom-order-content";

export const dynamic = "force-dynamic";

export default async function CustomOrderPage() {
  const slug = (await getRequestStoreSlug()) ?? DEFAULT_TENANT_ID;
  const store = await getStoreBySlug(slug);
  if (!store) {
    throw new Error("فروشگاه پیش‌فرض برای ثبت سفارش اختصاصی پیدا نشد.");
  }
  const customer = await getOptionalCustomerContext();
  if (!customer) {
    redirect(`/login?next=${encodeURIComponent("/custom-order")}`);
  }
  if (customer.tenantId !== store.id) {
    redirect(`/${customer.tenantId}/custom-order`);
  }

  return <CustomOrderContent returnPath="/custom-order" />;
}
