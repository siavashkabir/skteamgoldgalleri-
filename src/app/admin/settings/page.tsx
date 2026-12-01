import { Suspense } from "react";
import { getTenantAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import StoreSettingsForm, { type StoreSettings } from "./settings-form";


export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-white/[0.03]" />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  const { tenantId } = await getTenantAdminContext();
  const result = await db.execute({
    sql: `SELECT instagram_url, telegram_url, whatsapp_url, phone_numbers,
                 address_text, location_url
          FROM tenants WHERE id = ?`,
    args: [tenantId],
  });
  const tenantSettings = await db.execute({
    sql: "SELECT * FROM tenant_settings WHERE tenant_id = ?",
    args: [tenantId],
  });
  const extra = tenantSettings.rows[0];
  let shipping: { presto?: number; tipax?: number; by_city?: Record<string, number> } = {};
  try { shipping = typeof extra?.shipping_config === "string" ? JSON.parse(extra.shipping_config) : {}; } catch {}
  const row = result.rows[0];
  if (!row) {
    throw new Error("فروشگاه مرتبط با حساب کاربری پیدا نشد.");
  }

  const settings: StoreSettings = {
    instagramUrl: row.instagram_url === null ? "" : String(row.instagram_url),
    telegramUrl: row.telegram_url === null ? "" : String(row.telegram_url),
    whatsappUrl: row.whatsapp_url === null ? "" : String(row.whatsapp_url),
    phoneNumbers: parsePhoneNumbers(row.phone_numbers).join("\n"),
    addressText: row.address_text === null ? "" : String(row.address_text),
    locationUrl: row.location_url === null ? "" : String(row.location_url),
    zarinpalMerchantId: extra?.zarinpal_merchant_id == null ? "" : String(extra.zarinpal_merchant_id),
    zarinpalEnabled: extra ? Number(extra.zarinpal_enabled) === 1 : false,
    smsApiKey: extra?.sms_api_key == null ? "" : String(extra.sms_api_key),
    smsEnabled: extra ? Number(extra.sms_enabled) === 1 : false,
    otpTemplate: extra?.otp_template == null ? "" : String(extra.otp_template),
    orderSmsTemplate: extra?.order_sms_template == null ? "" : String(extra.order_sms_template),
    shippingPresto: shipping.presto ?? 0,
    shippingTipax: shipping.tipax ?? 0,
    shippingCityRates: Object.entries(shipping.by_city ?? {}).map(([city, amount]) => `${city}: ${amount}`).join("\n"),
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold sm:text-3xl">تنظیمات فروشگاه</h1>
      <p className="mt-2 text-sm text-[#969387]">
        راه‌های ارتباطی فروشگاه را ویرایش کنید.
      </p>
      <StoreSettingsForm settings={settings} />
    </div>
  );
}

function parsePhoneNumbers(value: unknown): string[] {
  const parsed: unknown = JSON.parse(typeof value === "string" ? value : "[]");
  if (!Array.isArray(parsed) || !parsed.every((phone) => typeof phone === "string")) {
    throw new Error("شماره‌های تماس ذخیره‌شده معتبر نیستند.");
  }
  return parsed;
}
