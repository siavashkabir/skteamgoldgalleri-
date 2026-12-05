import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";
import { db } from "@/lib/db";

// دامنه‌هایی که پنل مادر و لاگین هستن — نباید rewrite بشن
const ADMIN_HOSTS = new Set([
  "panel.skteam.ir",
  "www.skteam.ir",
  "skteam.ir",
]);

function isAdminHost(hostname: string): boolean {
  if (ADMIN_HOSTS.has(hostname)) return true;
  if (hostname.includes("localhost")) return true;
  if (hostname.includes("127.0.0.1")) return true;
  if (hostname.endsWith(".workers.dev")) return true;
  return false;
}

async function handleAuth(
  request: NextRequest,
  pathname: string,
): Promise<NextResponse | null> {
  const isProtected =
    pathname.startsWith("/master-admin") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/profile");
  if (!isProtected) return null;

  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    return NextResponse.redirect(loginUrl);
  }
  return response;
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const hostname = (request.headers.get("host") || "").split(":")[0].toLowerCase();

  // ۱) دامنه‌های ادمین/پنل — فقط auth، بدون rewrite
  if (isAdminHost(hostname)) {
    const authResponse = await handleAuth(request, pathname);
    return authResponse ?? NextResponse.next({ request });
  }

  // ۲) دامنه‌های فروشگاه — جستجو در DB
  try {
    const result = await db.execute({
      sql: "SELECT slug FROM tenants WHERE lower(trim(domain)) = ? LIMIT 1",
      args: [hostname],
    });

    if (result.rows.length === 0) {
      // دامنه ناشناخته — ۴۰۴، نه fallback به skteam
      const url = request.nextUrl.clone();
      url.pathname = "/_unknown-domain";
      return NextResponse.rewrite(url);
    }

    const slug = String(result.rows[0].slug);

    // اگه مسیر از قبل با /slug شروع می‌شه، rewrite نکن (جلوگیری از حلقه)
    if (pathname === `/${slug}` || pathname.startsWith(`/${slug}/`)) {
      return NextResponse.next({ request });
    }

    const newPath = pathname === "/" ? `/${slug}` : `/${slug}${pathname}`;
    return NextResponse.rewrite(new URL(newPath, request.url));
  } catch (error) {
    console.error("Domain routing DB error:", error);
    return NextResponse.next({ request });
  }
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
