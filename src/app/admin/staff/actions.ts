"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getTenantAdminContext, SUPER_ADMIN_EMAIL } from "@/lib/admin-context";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { isStaffPermission } from "@/lib/staff-permissions";
import type { AdminActionState } from "../action-state";

export async function inviteStaff(
  _previous: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const { tenantId } = await getTenantAdminContext();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const permissions = readPermissions(formData);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !permissions) {
    return { error: "ایمیل و حداقل یک سطح دسترسی معتبر را وارد کنید." };
  }
  const result = await db.execute({
    sql: "SELECT domain, owner_email FROM tenants WHERE id = ?",
    args: [tenantId],
  });
  const tenant = result.rows[0];
  if (!tenant) throw new Error("فروشگاه پیدا نشد.");
  if (email === SUPER_ADMIN_EMAIL || email === String(tenant.owner_email ?? "").trim().toLowerCase()) {
    return { error: "ایمیل همکار باید با ایمیل مالک و مدیر کل متفاوت باشد." };
  }
  const domain = String(tenant.domain ?? "").trim().toLowerCase();
  if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) {
    return { error: "پیش از دعوت، دامنه معتبر فروشگاه را در پنل مدیر کل ثبت کنید." };
  }
  const existing = await db.execute({
    sql: "SELECT 1 FROM tenant_staff WHERE tenant_id = ? AND lower(trim(email)) = ?",
    args: [tenantId, email],
  });
  if (existing.rows.length) return { error: "این همکار قبلاً دعوت شده است." };

  const supabase = await getSupabaseAdminClient();
  const { data, error } = await supabase.auth.admin.inviteUserByEmail(email, {
    redirectTo: `https://${domain}/reset-password`,
  });
  if (error || !data.user) {
    return { error: `دعوت ارسال نشد: ${error?.message ?? "حساب کاربری ایجاد نشد."}` };
  }
  const profile = await db.execute({
    sql: "SELECT 1 FROM profiles WHERE id = ?",
    args: [data.user.id],
  });
  if (profile.rows.length) {
    return { error: "این حساب به پروفایل دیگری تعلق دارد و نمی‌توان آن را به عنوان همکار افزود." };
  }
  try {
    await db.execute({
      sql: "INSERT INTO tenant_staff (user_id, tenant_id, email, permissions) VALUES (?, ?, ?, ?)",
      args: [data.user.id, tenantId, email, JSON.stringify(permissions)],
    });
  } catch (insertError) {
    console.error("Could not save an invited staff member", insertError);
    return { error: "دعوت ارسال شد اما ثبت دسترسی انجام نشد؛ حساب را در Supabase بررسی کنید." };
  }
  revalidatePath("/admin/staff");
  return { success: "دعوت ارسال شد؛ همکار پس از تأیید ایمیل و تعیین رمز می‌تواند وارد شود." };
}

export async function updateStaff(
  _previous: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const { tenantId } = await getTenantAdminContext();
  const userId = String(formData.get("user_id") ?? "");
  const permissions = readPermissions(formData);
  if (!userId || !permissions) return { error: "حداقل یک سطح دسترسی معتبر انتخاب کنید." };
  const result = await db.execute({
    sql: "UPDATE tenant_staff SET permissions = ? WHERE user_id = ? AND tenant_id = ?",
    args: [JSON.stringify(permissions), userId, tenantId],
  });
  if (!result.rowsAffected) return { error: "همکار پیدا نشد." };
  revalidatePath("/admin/staff");
  return { success: "دسترسی همکار به‌روزرسانی شد." };
}

export async function revokeStaff(
  _previous: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const { tenantId } = await getTenantAdminContext();
  const userId = String(formData.get("user_id") ?? "");
  const result = await db.execute({
    sql: "DELETE FROM tenant_staff WHERE user_id = ? AND tenant_id = ?",
    args: [userId, tenantId],
  });
  if (!result.rowsAffected) return { error: "همکار پیدا نشد." };
  revalidatePath("/admin/staff");
  return { success: "دسترسی همکار لغو شد؛ حساب Supabase حذف نشده است." };
}

function readPermissions(formData: FormData) {
  const values = formData.getAll("permissions");
  if (!values.length || !values.every(isStaffPermission)) return null;
  return [...new Set(values)];
}
