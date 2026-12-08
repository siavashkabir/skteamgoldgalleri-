"use client";

import { useActionState } from "react";
import { saveInstagramReaderToken, type TenantActionState } from "./actions";

const initialState: TenantActionState = {};

export default function InstagramReaderForm({ hasToken }: { hasToken: boolean }) {
  const [state, action, pending] = useActionState(
    saveInstagramReaderToken,
    initialState,
  );
  return (
    <form
      action={action}
      className="rounded-2xl border border-white/[0.07] bg-[#171716] p-5 sm:p-6"
    >
      <p className="text-xs leading-6 text-[#858378]">
        اینستاگرام درخواست سرور را بدون کوکی می‌بندد. برای خواندن متن پیج عمومی، یک
        توکن سرویس خواندن پیج (Apify) لازم است. این توکن فقط در پنل مرکزی ذخیره
        می‌شود و فروشگاه‌ها آن را نمی‌بینند.
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          autoComplete="off"
          className="h-11 w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 text-sm text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60"
          dir="ltr"
          maxLength={300}
          name="instagram_reader_token"
          placeholder={hasToken ? "توکن قبلی ذخیره شده است" : "توکن Apify"}
          required
          type="password"
        />
        <button
          className="h-11 shrink-0 rounded-xl bg-[#d6ad56] px-4 text-sm font-semibold text-[#211a0d] disabled:opacity-60"
          disabled={pending}
          type="submit"
        >
          {pending ? "در حال ذخیره…" : "ذخیره توکن"}
        </button>
      </div>
      <p className="mt-2 text-[11px] leading-5 text-[#77766e]">
        {hasToken
          ? "یک توکن ذخیره شده است. اگر توکن تازه وارد کنی، جایگزین می‌شود."
          : "بدون توکن، صفحهٔ اینستاگرام فقط با مسیرهای رایگان خوانده می‌شود و اینستاگرام معمولاً آن را می‌بندد."}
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
