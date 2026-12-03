import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";
import { isValidTenantDomain, normalizeTenantHost } from "@/lib/tenant-domain";
import { resolveTenantDomain } from "@/lib/tenant-domain-resolver";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const host = normalizeTenantHost(
    request.nextUrl.hostname ||
      request.headers.get("host")?.split(",")[0] ||
      request.headers.get("x-forwarded-host")?.split(",")[0] ||
      "",
  );
  const isCustomDomain =
    isValidTenantDomain(host) && !host.endsWith(".workers.dev");
  if (host.endsWith(".workers.dev") && process.env.NODE_ENV === "production") {
    return new NextResponse("Not Found", { status: 404 });
  }
  const customStoreSlug = isCustomDomain
    ? await resolveTenantDomain(host)
    : null;
  const isPlatformControlRoute =
    pathname === "/" ||
    pathname.startsWith("/api/") ||
    pathname === "/login" ||
    pathname === "/master-login" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/master-admin" ||
    pathname.startsWith("/master-admin/") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml";
  if (
    process.env.NODE_ENV === "production" &&
    !customStoreSlug &&
    !isPlatformControlRoute
  ) {
    return new NextResponse("Not Found", { status: 404 });
  }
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
  const platformHost = normalizeTenantHost(
    process.env.PLATFORM_HOSTNAME ?? "panel.skteam.ir",
  );
  if (
    process.env.NODE_ENV === "production" &&
    isMasterAdminRoute &&
    host !== platformHost
  ) {
    return new NextResponse("Not Found", { status: 404 });
  }

  if (
    isCustomDomain &&
    customStoreSlug &&
    !platformRoute &&
    !isMasterAdminRoute
  ) {
    const hasStoreSlug =
      pathname === `/${customStoreSlug}` ||
      pathname.startsWith(`/${customStoreSlug}/`);
    if (hasStoreSlug) {
      const cleanUrl = request.nextUrl.clone();
      const cleanedPathname =
        pathname.slice(customStoreSlug.length + 1) || "/";
      if (cleanedPathname === pathname) {
        return NextResponse.next();
      }
      cleanUrl.pathname = cleanedPathname;
      return NextResponse.redirect(cleanUrl, 308);
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete("x-tenant-slug");
  if (customStoreSlug) {
    requestHeaders.set("x-tenant-slug", customStoreSlug);
  }
  const rewriteUrl =
    customStoreSlug && !platformRoute && !isMasterAdminRoute
      ? request.nextUrl.clone()
      : null;
  if (rewriteUrl) {
    rewriteUrl.pathname = `/${customStoreSlug}${
      pathname === "/" ? "" : pathname
    }`;
  }

  const createResponse = () =>
    rewriteUrl
      ? NextResponse.rewrite(rewriteUrl, {
          request: { headers: requestHeaders },
        })
      : NextResponse.next({ request: { headers: requestHeaders } });

  const isAdminRoute =
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/master-admin" ||
    pathname.startsWith("/master-admin/");

  let response = createResponse();
  const hasSupabaseSessionCookie = request.cookies
    .getAll()
    .some(
      ({ name }) =>
        name.startsWith("sb-") && name.includes("-auth-token"),
    );
  if (!isAdminRoute && !hasSupabaseSessionCookie) {
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        requestHeaders.set("cookie", request.cookies.toString());
        response = createResponse();
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  try {
    const { error } = await supabase.auth.getClaims();
    if (
      error &&
      error.status !== 401 &&
      error.name !== "AuthSessionMissingError"
    ) {
      console.error("Proxy authentication check failed:", error);
    }
  } catch (error) {
    console.error("Proxy authentication check could not complete:", error);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/).*)"],
};
