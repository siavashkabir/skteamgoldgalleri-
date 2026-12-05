"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSuperAdminContext } from "@/lib/admin-context";
import { parseThemeSettings, type ThemeSettings } from "@/lib/theme-settings";

/**
 * ذخیرهٔ تم تأییدشدهٔ دستیار پوسته.
 * - فقط مدیر کل پلتفرم اجازه دارد.
 * - تم دوباره با parseThemeSettings اعتبارسنجی می‌شود تا هیچ مقدار نامعتبری
 *   (رنگ غیرهگز، شفافیت خارج از بازه، URL نامعتبر) در ستون theme_settings نوشته نشود.
 * - همان ستون فعلی فروشگاه به‌روزرسانی می‌شود؛ نیازی به مایگریشن نیست.
 */
export async function saveTenantThemeFromAssistant(
  tenantId: string,
  theme: ThemeSettings,
): Promise<{ error?: string; success?: string }> {
  const context = await getSuperAdminContext();
  if (context.role !== "super_admin") {
    return { error: "دسترسی فقط برای مدیر کل پلتفرم مجاز است." };
  }
  if (!tenantId) {
    return { error: "فروشگاه انتخاب نشده است." };
  }

  let validTheme: ThemeSettings;
  try {
    validTheme = parseThemeSettings(theme);
  } catch {
    return { error: "تم پیشنهادی معتبر نیست." };
  }

  const result = await db.execute({
    sql: "UPDATE tenants SET theme_settings = ? WHERE id = ?",
    args: [JSON.stringify(validTheme), tenantId],
  });
  if (result.rowsAffected === 0) {
    return { error: "فروشگاه پیدا نشد." };
  }

  revalidatePath("/master-admin");
  revalidatePath("/master-admin/theme-assistant");
  revalidatePath("/", "layout");
  revalidatePath("/[tenant_slug]", "page");

  return { success: "تم ذخیره شد و روی فروشگاه اعمال شد." };
}
