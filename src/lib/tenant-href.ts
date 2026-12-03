import type { StorefrontStore } from "@/lib/storefront-types";

type TenantLinkTarget = Pick<StorefrontStore, "slug" | "domain">;

export function tenantHref(
  tenant: TenantLinkTarget,
  path = "/",
  options: { customDomain?: boolean } = {},
): string {
  const cleanPath = normalizePath(path);
  if (options.customDomain || tenant.domain) {
    return cleanPath;
  }
  return `/${encodeURIComponent(tenant.slug)}${cleanPath === "/" ? "" : cleanPath}`;
}

export function tenantAbsoluteHref(
  tenant: TenantLinkTarget,
  path = "/",
): string {
  if (!tenant.domain) return "";
  const cleanPath = normalizePath(path);
  const domain = tenant.domain
    .replace(/^https?:\/\//i, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "");
  return `https://${domain}${cleanPath}`;
}

function normalizePath(path: string): string {
  if (!path || path === "/") return "/";
  const withSlash = path.startsWith("/") ? path : `/${path}`;
  return withSlash.replace(/\/{2,}/g, "/");
}
