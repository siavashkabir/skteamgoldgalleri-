import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getOptionalAuthenticatedProfile } from "@/lib/admin-context";
import { getRequestStoreSlug } from "@/lib/request-store";
import StorefrontDefaultLayout from "./(storefront)/storefront-default-layout";
import StorefrontPage from "./(storefront)/[tenant_slug]/page";
import { StorefrontProvider } from "./(storefront)/storefront-provider";

export default async function Home() {
  const requestHeaders = await headers();
  const hostname = (
    requestHeaders.get("x-forwarded-host")?.split(",")[0] ??
    requestHeaders.get("host") ??
    ""
  ).trim().toLowerCase().split(":")[0];
  if (hostname === "panel.skteam.ir") {
    redirect("/master-login");
  }

  let requestStoreSlug: string | null = null;
  try {
    requestStoreSlug = await getRequestStoreSlug();
  } catch (error) {
    console.error("Could not resolve the storefront host:", error);
  }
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

  let profile = null;
  try {
    profile = await getOptionalAuthenticatedProfile();
  } catch (error) {
    console.error("Could not read the authenticated profile:", error);
  }
  if (!profile) {
    redirect("/login");
  }

  redirect(
    profile.role === "customer"
      ? "/profile"
      : profile.role === "super_admin"
        ? "/master-admin"
        : "/admin",
  );
}
