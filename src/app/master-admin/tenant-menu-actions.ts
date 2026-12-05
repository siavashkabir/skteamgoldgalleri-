"use server";

import { revalidatePath } from "next/cache";
import { getSuperAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import {
  DEFAULT_MENU_SETTINGS,
  MENU_ITEM_IDS,
  parseMenuSettings,
  type MenuSettings,
} from "@/lib/tenant-menu";

/**
 * ذخیرهٔ چیدمان منوی فروشگاه از پنل مرکزی.
 * فقط مدیر ارشد؛ پنل فروشگاه این تنظیم را تغییر نمی‌دهد.
 */
export async function saveTenantMenu(
  tenantId: string,
  input: unknown,
): Promise<{ error?: string; menu?: MenuSettings }> {
  await getSuperAdminContext();
  const menu = parseMenuSettings(input);
  if (menu.order.length !== MENU_ITEM_IDS.length) {
    return { error: "چیدمان منو کامل نیست." };
  }
  await db.execute({
    sql: "UPDATE tenants SET menu_settings = ? WHERE id = ?",
    args: [JSON.stringify(menu), tenantId],
  });
  revalidatePath("/master-admin");
  return { menu };
}

export async function loadTenantMenu(tenantId: string): Promise<MenuSettings> {
  await getSuperAdminContext();
  try {
    const result = await db.execute({
      sql: "SELECT menu_settings FROM tenants WHERE id = ? LIMIT 1",
      args: [tenantId],
    });
    return parseMenuSettings(result.rows[0]?.menu_settings ?? null);
  } catch {
    // ستون menu_settings ممکن است هنوز مایگریشن نشده باشد.
    return DEFAULT_MENU_SETTINGS;
  }
}

export async function resetTenantMenu(tenantId: string) {
  await getSuperAdminContext();
  await db.execute({
    sql: "UPDATE tenants SET menu_settings = NULL WHERE id = ?",
    args: [tenantId],
  });
  revalidatePath("/master-admin");
  return { menu: DEFAULT_MENU_SETTINGS };
}
