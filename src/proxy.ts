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
  // دامنهٔ اختصاصی نیازی به بازنویسی مسیر ندارد: هر صفحه از روی هدر میزبان
  // فروشگاه را پیدا می‌کند. پیش از این با یک درخواست HTTP داخلی تلاش می‌شد
  // دامنه پیدا شود؛ آن درخواست در محیط ورکر شکست می‌خورد و نتیجه‌اش ۴۰۴ شدن
  // همهٔ صفحه‌های دامنه به‌جز صفحهٔ اصلی بود.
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
    !isCustomDomain &&
    !isPlatformPreview &&
    !isPlatformControlRoute
  ) {
    return new NextResponse("Not Found", { status: 404 });
  }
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

  // مسیر فروشگاه روی دامنهٔ اختصاصی همان مسیر ریشه است (/products، /articles، …)
  // و هر صفحه فروشگاه را از روی هدر میزبان پیدا می‌کند.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete("x-tenant-slug");
  const previewToken = request.nextUrl.searchParams.get("preview")?.trim();
  if (previewToken && previewToken.length <= 100) {
    requestHeaders.set("x-preview-token", previewToken);
  }

  const createResponse = () =>
    NextResponse.next({ request: { headers: requestHeaders } });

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


