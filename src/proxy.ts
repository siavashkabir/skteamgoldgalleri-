import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";
import { isValidTenantDomain, normalizeTenantHost } from "@/lib/tenant-domain";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const host = normalizeTenantHost(
    request.nextUrl.hostname ||
      request.headers.get("host")?.split(",")[0] ||
      request.headers.get("x-forwarded-host")?.split(",")[0] ||
      "",
  );
  if (request.headers.get("x-tenant-resolve") === "1") {
    return NextResponse.next();
  }
  const isCustomDomain =
    isValidTenantDomain(host) && !host.endsWith(".workers.dev");
  if (host.endsWith(".workers.dev") && process.env.NODE_ENV === "production") {
    return new NextResponse("Not Found", { status: 404 });
  }
  const customStoreSlug = isCustomDomain
    ? await resolveStoreSlug(request, host)
    : null;
  const platformHost = normalizeTenantHost(
    process.env.PLATFORM_HOSTNAME ?? "panel.skteam.ir",
  );
  const firstSegment = pathname.split("/").filter(Boolean)[0] ?? "";
  const knownRootRoutes = new Set([
    "_next", "api", "login", "master-login", "register", "forgot-password",
    "reset-password", "cart", "checkout", "wishlist", "contact",
    "custom-order", "profile", "products", "admin", "master-admin",
    "articles", "reels", "robots.txt", "sitemap.xml",
  ]);
  const isPlatformPreview =
    host === platformHost &&
    Boolean(firstSegment) &&
    !knownRootRoutes.has(firstSegment) &&
    /^[a-zA-Z0-9-]{1,120}$/.test(firstSegment);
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
    !isPlatformPreview &&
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
  const previewToken = request.nextUrl.searchParams.get("preview")?.trim();
  if (previewToken && previewToken.length <= 100) {
    requestHeaders.set("x-preview-token", previewToken);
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
  const requiresSession = isAdminRoute || isPlatformPreview;

  let response = createResponse();
  const hasSupabaseSessionCookie = request.cookies
    .getAll()
    .some(
      ({ name }) =>
        name.startsWith("sb-") && name.includes("-auth-token"),
    );
  if (isPlatformPreview && !hasSupabaseSessionCookie) {
    return new NextResponse("Not Found", { status: 404 });
  }
  if (!requiresSession && !hasSupabaseSessionCookie) {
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

const domainCache = new Map<string, { slug: string | null; expiresAt: number }>();

async function resolveStoreSlug(request: NextRequest, host: string) {
  const cached = domainCache.get(host);
  if (cached && cached.expiresAt > Date.now()) return cached.slug;
  try {
    const endpoint = new URL("/api/tenant-domain", request.nextUrl.origin);
    endpoint.searchParams.set("host", host);
    const response = await fetch(endpoint, {
      cache: "force-cache",
      headers: { "x-tenant-resolve": "1" },
      signal: AbortSignal.timeout(4000),
    });
    const payload = response.ok
      ? ((await response.json()) as { slug?: unknown })
      : null;
    const slug =
      typeof payload?.slug === "string" && payload.slug
        ? payload.slug
        : null;
    domainCache.set(host, { slug, expiresAt: Date.now() + 60_000 });
    return slug;
  } catch {
    domainCache.set(host, { slug: null, expiresAt: Date.now() + 10_000 });
    return null;
  }
}
