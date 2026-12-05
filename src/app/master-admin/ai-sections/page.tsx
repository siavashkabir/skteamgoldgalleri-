import { getSuperAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import AiSectionsPanel from "../ai-sections-panel";

export const dynamic = "force-dynamic";

export default async function AiSectionsPage() {
  await getSuperAdminContext();

  const result = await db.execute({
    sql: "SELECT id, name FROM tenants ORDER BY created_at DESC",
  });
  const tenants = result.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name),
  }));

  return (
    <main className="min-h-screen bg-[#10100f] px-4 py-8 text-[#f5f2e9] sm:px-6 lg:px-10">
      <div className="mx-auto w-full max-w-5xl">
        <header className="mb-6">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-[#77766e]">
            SK TEAM PLATFORM
          </p>
          <h1 className="mt-2 text-2xl font-semibold">مدل هوش مصنوعی هر بخش</h1>
          <p className="mt-2 text-sm text-[#929085]">
            برای هر بخش (مقاله، ریلز، محصول، پوسته، گفت‌وگو و سئو) مدل ارشد را انتخاب کنید.
            فهرست مدل‌ها از خود سرویس خوانده می‌شود و جست‌وجو دارد. این تنظیمات فقط از پنل مرکزی
            تغییر می‌کند و فروشگاه‌ها فقط از آن استفاده می‌کنند.
          </p>
        </header>

        <AiSectionsPanel tenants={tenants} />
      </div>
    </main>
  );
}
