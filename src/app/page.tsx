import { redirect } from "next/navigation";
import { getOptionalAuthenticatedProfile } from "@/lib/admin-context";
import { getRequestStoreSlug } from "@/lib/request-store";
import { DEFAULT_STORE_SLUG } from "@/lib/storefront-types";

export default async function Home() {
  const requestStoreSlug = await getRequestStoreSlug();
  if (requestStoreSlug) {
    redirect(`/${requestStoreSlug}`);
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
