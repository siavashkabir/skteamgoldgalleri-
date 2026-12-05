import "server-only";

import { db } from "@/lib/db";
import { parseMenuSettings, type MenuSettings } from "@/lib/tenant-menu";

/**
 * خواندن چیدمان منوی یک فروشگاه برای ویترین.
 * اگر ستون menu_settings هنوز مایگریشن نشده باشد، پیش‌فرض برمی‌گردد
 * تا ویترین در هیچ حالتی خطا ندهد.
 */
export async function loadStoreMenuSettings(tenantId: string): Promise<MenuSettings> {
  try {
    const result = await db.execute({
      sql: "SELECT menu_settings FROM tenants WHERE id = ? LIMIT 1",
      args: [tenantId],
    });
    return parseMenuSettings(result.rows[0]?.menu_settings ?? null);
  } catch {
    return parseMenuSettings(null);
  }
}
