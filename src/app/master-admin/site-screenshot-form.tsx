"use client";

import { useActionState } from "react";
import { saveSiteScreenshotSettings, type TenantActionState } from "./actions";

const initialState: TenantActionState = {};

export default function SiteScreenshotForm({
  hasToken,
  accountId,
}: {
  hasToken: boolean;
  accountId: string;
}) {
  const [state, action, pending] = useActionState(
    saveSiteScreenshotSettings,
    initialState,
  );
  return (
    <form
      action={action}
      className="rounded-2xl border border-white/[0.07] bg-[#171716] p-5 sm:p-6"
    >
      <p className="text-xs leading-6 text-[#858378]">
        با این تنظیم، دستیار مستر می‌تواند از صفحهٔ زندهٔ هر فروشگاه عکس بگیرد و
        ظاهر سایت را ببیند، نه فقط متن آن را. عکس‌گیری با سرویس «مرورگر ابری»
        کلودفلر انجام می‌شود. توکن با دسترسی Browser Rendering - Edit ساخته
        می‌شود و فقط در پنل مرکزی می‌ماند.
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <label className="text-[11px] text-[#858378]">
          شناسهٔ حساب کلودفلر
          <input
            autoComplete="off"
            className="mt-1 h-11 w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 text-sm text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60"
            defaultValue={accountId}
            dir="ltr"
            maxLength={64}
            name="site_screenshot_account_id"
            placeholder="Account ID"
            required
          />
        </label>
        <label className="text-[11px] text-[#858378]">
          توکن کلودفلر
          <input
            autoComplete="off"
            className="mt-1 h-11 w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 text-sm text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60"
            dir="ltr"
            maxLength={400}
            name="site_screenshot_token"
            placeholder={hasToken ? "توکن قبلی ذخیره شده است" : "API Token"}
            type="password"
          />
        </label>
      </div>
      <button
        className="mt-3 h-11 rounded-xl bg-[#d6ad56] px-4 text-sm font-semibold text-[#211a0d] disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "در حال ذخیره…" : "ذخیره تنظیم دیدن سایت"}
      </button>
      <p className="mt-2 text-[11px] leading-5 text-[#77766e]">
        {hasToken
          ? "توکن ذخیره شده است. اگر خانهٔ توکن را خالی بگذاری، توکن قبلی می‌ماند."
          : "بدون توکن، دکمهٔ «دیدن سایت» در چت دستیار کار نمی‌کند."}
      </p>
      {state.error || state.success ? (
        <p
          className={`mt-3 text-sm ${state.error ? "text-red-300" : "text-emerald-300"}`}
          role={state.error ? "alert" : "status"}
        >
          {state.error ?? state.success}
        </p>
      ) : null}
    </form>
  );
}
