import { db } from "@/lib/db";
import { getTenantAdminContext } from "@/lib/admin-context";
import { parseStaffPermissions } from "@/lib/staff-permissions";
import { InviteStaffForm, StaffRow } from "./staff-forms";
import { notFound } from "next/navigation";

export default async function StaffPage() {
  const context = await getTenantAdminContext();
  if (context.role !== "super_admin" && !context.enabledModules.includes("staff")) notFound();
  const { tenantId } = context;
  const result = await db.execute({
    sql: "SELECT user_id, email, permissions FROM tenant_staff WHERE tenant_id = ? ORDER BY created_at DESC",
    args: [tenantId],
  });
  return (
    <section className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">مدیریت همکاران</h1>
        <p className="mt-2 text-sm leading-7 text-[#969387]">دعوت از همکار و تعیین دسترسی هر بخش. دسترسی مشتریان شامل تاریخچه سفارش‌های آن‌هاست.</p>
      </div>
      <InviteStaffForm />
      <div className="space-y-3">
        {result.rows.map((row) => (
          <StaffRow key={String(row.user_id)} staff={{
            userId: String(row.user_id),
            email: String(row.email),
            permissions: parseStaffPermissions(row.permissions),
          }} />
        ))}
      </div>
    </section>
  );
}
