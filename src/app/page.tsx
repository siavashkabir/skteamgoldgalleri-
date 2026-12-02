import { redirect } from "next/navigation";
import { getOptionalAuthenticatedProfile } from "@/lib/admin-context";
import { getRequestStoreSlug } from "@/lib/request-store";
import { DEFAULT_STORE_SLUG } from "@/lib/storefront-types";
import StorefrontDefaultLayout from "./(storefront)/storefront-default-layout";
import StorefrontPage from "./(storefront)/[tenant_slug]/page";
import { StorefrontProvider } from "./(storefront)/storefront-provider";

export default async function Home() {
  const requestStoreSlug = await getRequestStoreSlug();
  if (requestStoreSlug) {
    return (
      <StorefrontProvider>
        <StorefrontDefaultLayout>
          <StorefrontPage
            params={Promise.resolve({ tenant_slug: requestStoreSlug })}
            searchParams={Promise.resolve({})}
          />
        </StorefrontDefaultLayout>
      </StorefrontProvider>
    );
  }

  const profile = await getOptionalAuthenticatedProfile();
  if (!profile) {
    redirect(`/${DEFAULT_STORE_SLUG}`);
  }

  redirect(
    profile.role === "customer"
      ? "/profile"
      : profile.role === "super_admin"
        ? "/master-admin"
        : "/admin",
  );
}
