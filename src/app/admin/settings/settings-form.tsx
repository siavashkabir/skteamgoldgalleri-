"use client";

import { useActionState } from "react";
import { saveStoreSettings } from "./actions";

export type StoreSettings = {
  enabledCurrencies: string[];
  showHeaderWidget: boolean;
  hasGold: boolean;
  instagramUrl: string;
  telegramUrl: string;
  whatsappUrl: string;
  phoneNumbers: string;
  addressText: string;
  locationUrl: string;
  zarinpalMerchantId: string;
  zarinpalEnabled: boolean;
  smsApiKey: string;
  smsEnabled: boolean;
  otpTemplate: string;
  orderSmsTemplate: string;
  shippingPresto: number;
  shippingTipax: number;
  shippingCityRates: string;
};

export default function StoreSettingsForm({
  settings,
}: {
  settings: StoreSettings;
}) {
  const [state, action, pending] = useActionState(saveStoreSettings, {});

  return (
    <form
      action={action}
      className="mt-7 max-w-3xl rounded-2xl border border-white/[0.08] bg-[#171716] p-5 sm:p-7"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
          شماره‌های تماس (هر شماره در یک خط)
          <textarea className={`${inputClass} min-h-24 py-3`} defaultValue={settings.phoneNumbers} maxLength={500} name="phone_numbers" rows={3} />
        </label>
        <fieldset className="rounded-xl border border-white/[0.08] p-4 sm:col-span-2">
          <legend className="px-2 text-sm">ویجت قیمت بازار</legend>
          <label className="flex items-center gap-2 text-sm">
            <input
              defaultChecked={settings.showHeaderWidget}
              name="show_header_widget"
              type="checkbox"
            />
            نمایش ویجت قیمت
          </label>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              ["USD", "دلار آمریکا"],
              ["EUR", "یورو"],
              ["AED", "درهم"],
              ["TRY", "لیر"],
              ["CNY", "یوان"],
              ...(settings.hasGold
                ? [["XAU", "انس"], ["18K", "طلای ۱۸ عیار"], ["BUBBLE", "حباب"]]
                : []),
            ].map(([id, label]) => (
              <label className="flex items-center gap-2 text-xs" key={id}>
                <input
                  defaultChecked={settings.enabledCurrencies.includes(id)}
                  name="enabled_currency"
                  type="checkbox"
                  value={id}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
          نشانی فروشگاه
          <textarea className={`${inputClass} min-h-20 py-3`} defaultValue={settings.addressText} maxLength={1000} name="address_text" rows={2} />
        </label>
        <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
          لینک Google Maps
          <input className={inputClass} defaultValue={settings.locationUrl} name="location_url" type="url" />
        </label>
        <label className="block text-sm text-[#c5c1b6]">
          لینک اینستاگرام
          <input
            className={inputClass}
            defaultValue={settings.instagramUrl}
            name="instagram_url"
            placeholder="https://instagram.com/..."
            type="url"
          />
        </label>
        <label className="block text-sm text-[#c5c1b6]">
          لینک تلگرام
          <input
            className={inputClass}
            defaultValue={settings.telegramUrl}
            name="telegram_url"
            placeholder="https://t.me/..."
            type="url"
          />
        </label>
        <label className="block text-sm text-[#c5c1b6] sm:col-span-2">
          لینک واتساپ
          <input
            className={inputClass}
            defaultValue={settings.whatsappUrl}
            name="whatsapp_url"
            placeholder="https://wa.me/..."
            type="url"
          />
        </label>
        <fieldset className="rounded-xl border border-white/[0.08] p-4 sm:col-span-2">
          <legend className="px-2 text-sm">پرداخت زرین‌پال</legend>
          <label className="flex items-center gap-2 text-sm"><input defaultChecked={settings.zarinpalEnabled} name="zarinpal_enabled" type="checkbox" /> فعال‌سازی پرداخت آنلاین</label>
          <input className={`${inputClass} mt-3`} defaultValue={settings.zarinpalMerchantId} dir="ltr" name="zarinpal_merchant_id" placeholder="Merchant ID زرین‌پال" />
        </fieldset>
        <fieldset className="rounded-xl border border-white/[0.08] p-4 sm:col-span-2">
          <legend className="px-2 text-sm">پیامک و OTP</legend>
          <label className="flex items-center gap-2 text-sm"><input defaultChecked={settings.smsEnabled} name="sms_enabled" type="checkbox" /> فعال‌سازی ارسال پیامک</label>
          <input className={`${inputClass} mt-3`} defaultValue={settings.smsApiKey} dir="ltr" name="sms_api_key" placeholder="API Key سرویس پیامکی" type="password" />
          <input className={`${inputClass} mt-3`} defaultValue={settings.otpTemplate} name="otp_template" placeholder="قالب OTP، مثل: کد ورود شما {code} است" />
          <input className={`${inputClass} mt-3`} defaultValue={settings.orderSmsTemplate} name="order_sms_template" placeholder="قالب پیام تأیید سفارش" />
        </fieldset>
        <fieldset className="rounded-xl border border-white/[0.08] p-4 sm:col-span-2">
          <legend className="px-2 text-sm">هزینه ارسال</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <input className={inputClass} defaultValue={settings.shippingPresto} min="0" name="shipping_presto" placeholder="هزینه پست پیشتاز" type="number" />
            <input className={inputClass} defaultValue={settings.shippingTipax} min="0" name="shipping_tipax" placeholder="هزینه تیپاکس" type="number" />
          </div>
          <textarea className={`${inputClass} mt-3 min-h-24 py-3`} defaultValue={settings.shippingCityRates} name="shipping_city_rates" placeholder={"تهران: 60000\nشیراز: 80000"} rows={4} />
        </fieldset>
      </div>

      <button className={`${buttonClass} mt-6`} disabled={pending} type="submit">
        {pending ? "در حال ذخیره..." : "ذخیره تنظیمات"}
      </button>
      {state.error || state.success ? (
        <p
          aria-live="polite"
          className={`mt-4 text-sm ${state.error ? "text-red-300" : "text-emerald-300"}`}
          role={state.error ? "alert" : "status"}
        >
          {state.error ?? state.success}
        </p>
      ) : null}
    </form>
  );
}

const inputClass =
  "mt-2 h-11 w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 text-sm text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60";
const buttonClass =
  "rounded-xl bg-[#d6ad56] px-4 py-2.5 text-sm font-semibold text-[#211a0d] transition hover:bg-[#e2bf70] disabled:opacity-60";
