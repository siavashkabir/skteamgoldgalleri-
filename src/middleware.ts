import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";
import { isValidTenantDomain, normalizeTenantHost } from "@/lib/tenant-domain";
import { DEFAULT_STORE_SLUG, DEFAULT_TENANT_ID } from "@/lib/storefront-types";

export const runtime = "nodejs";

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const host = normalizeTenantHost(
    request.nextUrl.hostname ||
      request.headers.get("host")?.split(",")[0] ||
      request.headers.get("x-forwarded-host")?.split(",")[0] ||
      "",
  );
  const isCustomDomain =
    isValidTenantDomain(host) && !host.endsWith(".workers.dev");
  const customStoreSlug = isCustomDomain
    ? await resolveStoreSlug(host)
    : null;
  const platformRoute =
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname === "/login" ||
    pathname === "/master-login" ||
    pathname === "/register" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/cart" ||
    pathname === "/checkout" ||
    pathname === "/wishlist" ||
    pathname === "/contact" ||
    pathname === "/custom-order" ||
    pathname === "/profile" ||
    pathname === "/products" ||
    pathname.startsWith("/products/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/master-admin" ||
    pathname.startsWith("/master-admin/") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml";

  const isMasterAdminRoute =
    pathname === "/master-admin" ||
    pathname === "/master-login" ||
    pathname.startsWith("/master-admin/");

  if (isCustomDomain && !platformRoute && !isMasterAdminRoute) {
    const aliases = [DEFAULT_STORE_SLUG, DEFAULT_TENANT_ID];
    const alias = aliases.find(
      (value) =>
        pathname === `/${value}` || pathname.startsWith(`/${value}/`),
    );
    if (
      alias
    ) {
      const cleanUrl = request.nextUrl.clone();
      cleanUrl.pathname = pathname.slice(alias.length + 1) || "/";
      return NextResponse.redirect(cleanUrl, 308);
    }
  }

  if (customStoreSlug && !platformRoute && !isMasterAdminRoute) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = `/${customStoreSlug}${pathname === "/" ? "" : pathname}`;
    return NextResponse.rewrite(rewriteUrl);
  }

  const isAdminRoute =
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/master-admin" ||
    pathname.startsWith("/master-admin/");

  if (!isAdminRoute) {
    const requestHeaders = new Headers(request.headers);
    requestHeaders.delete("x-tenant-domain-host");
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { error } = await supabase.auth.getClaims();
  if (
    error &&
    error.status !== 401 &&
    error.name !== "AuthSessionMissingError"
  ) {
    throw error;
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/).*)"],
};

async function resolveStoreSlug(host: string) {
  try {
    const endpoint = new URL(
      "https://skteamgoldgalleri.sk-team-it.workers.dev/api/tenant-domain",
    );
    endpoint.searchParams.set("host", host);
    const response = await fetch(endpoint, {
      cache: "force-cache",
      signal: AbortSignal.timeout(4000),
    });
    if (!response.ok) return null;
    const data = (await response.json()) as { slug?: unknown };
    return typeof data.slug === "string" && data.slug ? data.slug : null;
  } catch {
    return null;
  }
}
