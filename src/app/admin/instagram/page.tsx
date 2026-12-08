import { notFound } from "next/navigation";
import { getTenantAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import InstagramAnalyzer from "./instagram-analyzer";

export default async function InstagramPage() {
  const context = await getTenantAdminContext();
  if (context.role !== "super_admin" && !context.enabledModules.includes("ai")) {
    notFound();
  }
  const result = await db.execute({
    sql: "SELECT instagram_url FROM tenants WHERE id = ? LIMIT 1",
    args: [context.tenantId],
  });
  const instagramUrl =
    result.rows[0]?.instagram_url == null ? "" : String(result.rows[0].instagram_url);
  return (
    <section>
      <h1 className="text-2xl font-semibold sm:text-3xl">اینستاگرام و محتوا</h1>
      <p className="mt-2 text-sm text-[#969387]">
        پیج اینستاگرام فروشگاه را بخوان و از مطالب آن تحلیل، مقاله یا سناریوی ریلز
        بساز. خواندن فقط از صفحهٔ عمومی پیج انجام می‌شود.
      </p>
      <InstagramAnalyzer defaultAddress={instagramUrl} />
    </section>
  );
}
