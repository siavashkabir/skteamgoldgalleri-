"use client";

export default function TenantStorefrontError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-[65vh] flex-col items-center justify-center gap-4 p-6 text-center">
      <h2 className="text-xl font-bold">خطا در بارگذاری صفحه</h2>
      <p className="max-w-md text-sm text-neutral-600">
        لطفاً اتصال اینترنت خود را بررسی کنید یا VPN را روشن کنید و دوباره تلاش کنید.
      </p>
      <button
        type="button"
        onClick={reset}
        className="rounded-lg bg-neutral-900 px-5 py-2 text-sm text-white"
      >
        تلاش مجدد
      </button>
    </div>
  );
}
