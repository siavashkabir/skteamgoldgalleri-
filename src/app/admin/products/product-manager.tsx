import { requireTenantModule } from "@/lib/admin-context";
import { getBusinessFeatures, resolveBusinessKind } from "@/lib/tenant-features";
import type { AdminCategory } from "../categories/category-manager";
import ProductManagerClient, {
  type AdminProduct,
} from "./product-manager-client";

export type { AdminProduct } from "./product-manager-client";

export default async function ProductManager({
  categories,
  products,
}: {
  categories: AdminCategory[];
  products: AdminProduct[];
}) {
  const context = await requireTenantModule("ecommerce");
  const businessKind = resolveBusinessKind(
    context.businessType,
    context.enabledModules,
  );
  return (
    <ProductManagerClient
      aiEnabled={context.role === "super_admin" || context.enabledModules.includes("ai")}
      businessKind={businessKind}
      businessFeatures={getBusinessFeatures(context.businessType, context.enabledModules)}
      categories={categories}
      products={products}
    />
  );
}
