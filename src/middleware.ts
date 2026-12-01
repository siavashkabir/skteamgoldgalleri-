import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getWwwRedirectHost } from "@/lib/www-redirect";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";

export const runtime = "nodejs";

export async function middleware(request: NextRequest) {
  const host = request.headers.get("host") ?? request.nextUrl.host;
  const wwwHost = getWwwRedirectHost(host);
  if (wwwHost) {
    const target = request.nextUrl.clone();
    target.host = wwwHost;
    target.port = "";
    target.protocol = "https:";
    // 301 for navigations; 308 keeps the method/body of non-GET requests.
    const permanent = request.method === "GET" || request.method === "HEAD";
    return NextResponse.redirect(target, permanent ? 301 : 308);
  }

  const pathname = request.nextUrl.pathname;
  const isAdminRoute =
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname === "/master-admin" ||
    pathname.startsWith("/master-admin/");

  if (!isAdminRoute) {
    return NextResponse.next({ request });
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
