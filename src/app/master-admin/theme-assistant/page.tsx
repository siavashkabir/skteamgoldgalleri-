import { Suspense } from "react";
import Link from "next/link";
import { db } from "@/lib/db";
import { getSuperAdminContext } from "@/lib/admin-context";
import { parseThemeSettings } from "@/lib/theme-settings";
import ThemeAssistantPanel from "../theme-assistant-panel";

export const dynamic = "force-dynamic";

export default function ThemeAssistantPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[#10100f]" />}>
      <ThemeAssistantContent />
    </Suspense>
  );
}

async function ThemeAssistantContent() {
  await getSuperAdminContext();

  const result = await db.execute({
    sql: "SELECT id, name, theme_settings FROM tenants ORDER BY created_at DESC",
  });
  const tenants = result.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
    theme: parseThemeSettings(row.theme_settings),
  }));

  return (
    <main className="min-h-screen bg-[#10100f] px-4 py-8 text-[#f5f2e9] sm:px-6 lg:px-10">
      <div className="mx-auto w-full max-w-5xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.16em] text-[#77766e]">
              SK TEAM PLATFORM
            </p>
            <h1 className="mt-2 text-2xl font-semibold">دستیار پوسته</h1>
            <p className="mt-2 text-sm text-[#929085]">
              تم فروشگاه را با جملهٔ فارسی تغییر دهید، نتیجه را در پیش‌نمایش زنده ببینید و
              فقط با تأیید خودتان ذخیره کنید.
            </p>
          </div>
          <Link
            className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#c5c1b6] hover:bg-white/[0.04]"
            href="/master-admin"
          >
            بازگشت به پنل مادر
          </Link>
        </header>

        <ThemeAssistantPanel tenants={tenants} />
      </div>
    </main>
  );
}
