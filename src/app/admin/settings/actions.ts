"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getTenantAdminContext } from "@/lib/admin-context";
import type { AdminActionState } from "../action-state";

export async function saveStoreSettings(
  _previousState: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const { tenantId } = await getTenantAdminContext();
  const instagramUrl = readText(formData, "instagram_url");
  const telegramUrl = readText(formData, "telegram_url");
  const whatsappUrl = readText(formData, "whatsapp_url");
  const phoneNumbers = readText(formData, "phone_numbers")
    .split(/\r?\n/)
    .map((phone) => phone.trim())
    .filter(Boolean);
  const addressText = readText(formData, "address_text");
  const locationUrl = readText(formData, "location_url");
  const enabledCurrencies = formData.getAll("enabled_currency");
  const showHeaderWidget = formData.get("show_header_widget") ? 1 : 0;
  const zarinpalMerchantId = readText(formData, "zarinpal_merchant_id");
  const zarinpalEnabled = formData.get("zarinpal_enabled") ? 1 : 0;
  const smsApiKey = readText(formData, "sms_api_key");
  const smsEnabled = formData.get("sms_enabled") ? 1 : 0;
  const otpTemplate = readText(formData, "otp_template");
  const orderSmsTemplate = readText(formData, "order_sms_template");
  const shippingJson = JSON.stringify({
    presto: Number(readText(formData, "shipping_presto") || 0),
    tipax: Number(readText(formData, "shipping_tipax") || 0),
    by_city: Object.fromEntries(
      readText(formData, "shipping_city_rates")
        .split("\n")
        .map((line) => line.split(":").map((part) => part.trim()))
        .filter((parts) => parts.length === 2 && parts[1])
        .map(([city, amount]) => [city, Number(amount) || 0]),
    ),
  });
  if (locationUrl && !isHttpUrl(locationUrl)) {
    return { error: "نشانی موقعیت مکانی باید با http یا https شروع شود." };
  }
  if (addressText.length > 1000 || phoneNumbers.length > 10) {
    return { error: "نشانی یا تعداد شماره‌های تماس معتبر نیست." };
  }
  if (
    !enabledCurrencies.length ||
    !enabledCurrencies.every(
      (value) =>
        typeof value === "string" &&
        ["USD", "EUR", "AED", "TRY", "CNY", "XAU", "18K", "BUBBLE"].includes(value),
    )
  ) {
    return { error: "حداقل یک واحد قیمت معتبر انتخاب کنید." };
  }
  if (phoneNumbers.some((phone) => phone.length > 40)) {
    return { error: "شماره تماس معتبر نیست." };
  }

  for (const [label, value] of [
    ["اینستاگرام", instagramUrl],
    ["تلگرام", telegramUrl],
    ["واتساپ", whatsappUrl],
  ]) {
    if (value && !isHttpUrl(value)) {
      return { error: `نشانی ${label} باید با http یا https شروع شود.` };
    }
  }

  await db.execute({
    sql: `UPDATE tenants
          SET instagram_url = ?, telegram_url = ?, whatsapp_url = ?,
              phone_numbers = ?, address_text = ?, location_url = ?, social_links = ?,
              enabled_currencies = ?, show_header_widget = ?
          WHERE id = ?`,
    args: [
      instagramUrl || null,
      telegramUrl || null,
      whatsappUrl || null,
      JSON.stringify(phoneNumbers),
      addressText || null,
      locationUrl || null,
      JSON.stringify({
        instagram: instagramUrl,
        telegram: telegramUrl,
        whatsapp: whatsappUrl,
      }),
      JSON.stringify(enabledCurrencies),
      showHeaderWidget,
      tenantId,
    ],
  });
  await db.execute({
    sql: `INSERT INTO tenant_settings (
            tenant_id, zarinpal_merchant_id, zarinpal_enabled, sms_api_key,
            sms_enabled, shipping_config, otp_template, order_sms_template
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(tenant_id) DO UPDATE SET
            zarinpal_merchant_id=excluded.zarinpal_merchant_id,
            zarinpal_enabled=excluded.zarinpal_enabled,
            sms_api_key=excluded.sms_api_key,
            sms_enabled=excluded.sms_enabled,
            shipping_config=excluded.shipping_config,
            otp_template=excluded.otp_template,
            order_sms_template=excluded.order_sms_template,
            updated_at=datetime('now')`,
    args: [
      tenantId,
      zarinpalMerchantId || null,
      zarinpalEnabled,
      smsApiKey || null,
      smsEnabled,
      shippingJson,
      otpTemplate || null,
      orderSmsTemplate || null,
    ],
  });

  revalidatePath("/admin");
  revalidatePath("/admin/settings");
  revalidatePath("/", "layout");
  return { success: "تنظیمات فروشگاه ذخیره شد." };
}

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
