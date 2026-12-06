"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="fa" dir="rtl">
      <body style={{ fontFamily: "sans-serif", textAlign: "center", padding: "4rem 1rem" }}>
        <h2>خطا در ارتباط با سرور</h2>
        <p>
          لطفاً اتصال اینترنت خود را بررسی کنید یا VPN را روشن کنید و دوباره
          تلاش کنید.
        </p>
        <button type="button" onClick={reset}>
          تلاش مجدد
        </button>
      </body>
    </html>
  );
}
