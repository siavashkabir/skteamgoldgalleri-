"use client";

import { useEffect } from "react";

export default function MasterAdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Master admin failed", error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#10100f] px-5 text-[#f5f2e9]">
      <div className="w-full max-w-md rounded-2xl border border-red-400/20 bg-[#171716] p-6 text-center">
        <h1 className="text-base font-semibold">بارگذاری پنل انجام نشد</h1>
        <p className="mt-2 text-xs leading-6 text-[#9c9a90]">
          ارتباط با پایگاه داده یا سرور برقرار نشد. یک‌بار دیگر تلاش کنید؛ اگر تکرار شد
          لاگ دیپلوی را بررسی کنید.
        </p>
        {error.digest ? (
          <p className="mt-2 font-mono text-[10px] text-[#77766e]" dir="ltr">
            {error.digest}
          </p>
        ) : null}
        <button
          className="mt-5 rounded-xl bg-[#d6ad56] px-4 py-2.5 text-sm font-semibold text-[#211a0d] hover:bg-[#e2bf70]"
          onClick={reset}
          type="button"
        >
          تلاش مجدد
        </button>
      </div>
    </div>
  );
}
