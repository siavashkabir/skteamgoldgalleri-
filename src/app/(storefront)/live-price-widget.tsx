"use client";
import { useState } from "react";
import { useMarketPrice } from "./market-price-context";
const AVAILABLE_CURRENCIES: Record<string, { label: string; format: (v: number | undefined) => string }> = {
  USD: { label: "دلار آمریکا", format: (v) => (v && v > 0) ? `${Math.round(v).toLocaleString("fa-IR")} تومان` : "نامشخص" },
  EUR: { label: "یورو", format: (v) => (v && v > 0) ? `${Math.round(v).toLocaleString("fa-IR")} تومان` : "نامشخص" },
  AED: { label: "درهم امارات", format: (v) => (v && v > 0) ? `${Math.round(v).toLocaleString("fa-IR")} تومان` : "نامشخص" },
  TRY: { label: "لیر ترکیه", format: (v) => (v && v > 0) ? `${Math.round(v).toLocaleString("fa-IR")} تومان` : "نامشخص" },
  CNY: { label: "یوان چین", format: (v) => (v && v > 0) ? `${Math.round(v).toLocaleString("fa-IR")} تومان` : "نامشخص" },
  XAU: { label: "انس جهانی", format: (v) => (v && v > 0) ? `$${Math.round(v).toLocaleString("en-US")}` : "نامشخص" },
  "18K": { label: "طلای ۱۸ عیار", format: (v) => (v && v > 0) ? `${Math.round(v).toLocaleString("fa-IR")} تومان` : "نامشخص" },
  BUBBLE: { label: "حباب بازار", format: (v) => (v !== undefined && v !== null) ? `${v > 0 ? "+" : ""}${v.toLocaleString("fa-IR", { maximumFractionDigits: 1 })}٪` : "-" },
};
export default function LivePriceWidget({
  showWidget,
  enabledCurrencies,
  preferGold = false,
}: {
  showWidget?: boolean;
  enabledCurrencies?: string | null;
  preferGold?: boolean;
}) {
  const { price } = useMarketPrice();
  const [isOpen, setIsOpen] = useState(false);
  if (!showWidget) return null;
  if (!price?.items) {
    return (
      <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-center text-xs text-[var(--color-muted)]">
        قیمت معتبر بازار هنوز دریافت نشده است.
      </div>
    );
  }
  let selected = preferGold
    ? ["USD", "XAU", "18K", "BUBBLE"]
    : ["USD", "EUR", "AED", "TRY", "CNY"];
  try {
    if (enabledCurrencies) selected = JSON.parse(enabledCurrencies);
  } catch {
    selected = preferGold
      ? ["USD", "XAU", "18K", "BUBBLE"]
      : ["USD", "EUR", "AED", "TRY", "CNY"];
  }
  if (!preferGold) {
    const currencyOrder = ["USD", "EUR", "AED", "TRY", "CNY"];
    selected = [
      ...currencyOrder.filter((currency) => selected.includes(currency)),
      ...selected.filter((currency) => !currencyOrder.includes(currency)),
    ];
  }
  const priceMap: Record<string, number | undefined> = Object.fromEntries(
    Object.entries(price.items ?? {}).map(([key, item]) => [
      key,
      item.value > 0 ? item.value : undefined,
    ]),
  );
  selected = selected.filter((key) => priceMap[key] !== undefined);
  if (!selected.length) return (
    <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-center text-xs text-[var(--color-muted)]">
      قیمت بازار موقتاً در دسترس نیست.
    </div>
  );
  const mainItems = selected.slice(0, 4).map(key => ({ key, label: AVAILABLE_CURRENCIES[key]?.label || key, value: AVAILABLE_CURRENCIES[key]?.format(priceMap[key]) || "نامشخص" }));
  const extraItems = selected.slice(4).map(key => ({ key, label: AVAILABLE_CURRENCIES[key]?.label || key, value: AVAILABLE_CURRENCIES[key]?.format(priceMap[key]) || "نامشخص" }));
  return (
    <div className="border-t border-[var(--color-border)]/[0.06] bg-[var(--color-surface)]/90 relative backdrop-blur-md">
      <div className="mx-auto grid grid-cols-2 sm:grid-cols-4 gap-2 px-4 py-2 sm:gap-4 sm:px-8">
        {mainItems.map((item, idx) => (
          <div key={idx} className="min-w-0 rounded-lg border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/[0.05] px-2 py-1.5 text-center sm:px-3">
            <span className="block truncate text-[10px] text-[var(--color-text)]/70">{item.label}</span>
            <strong className="mt-0.5 block truncate text-[11px] font-semibold text-[var(--color-primary)] sm:text-xs">{item.value}</strong>
          </div>
        ))}
      </div>
      <p className="pb-1 text-center text-[9px] text-[var(--color-muted)]">
        قیمت فروش محافظه‌کارانه · آخرین به‌روزرسانی{" "}
        {new Intl.DateTimeFormat("fa-IR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }).format(new Date(price.updatedAt))}
      </p>
      {extraItems.length > 0 && (
        <div className="text-center pb-2">
          <button onClick={() => setIsOpen(!isOpen)} className="text-xs text-[var(--color-primary)] hover:underline">{isOpen ? "بستن" : "سایر ارزها"}</button>
          {isOpen && (<div className="absolute top-full left-0 right-0 z-50 bg-[var(--color-surface)] border border-[var(--color-border)] p-4 shadow-2xl grid grid-cols-2 sm:grid-cols-4 gap-2">{extraItems.map((item, idx) => (<div key={idx} className="min-w-0 rounded-lg border border-[var(--color-border)] bg-[var(--color-card)] px-2 py-1.5 text-center"><span className="block truncate text-[10px] text-[var(--color-muted)]">{item.label}</span><strong className="mt-0.5 block truncate text-[11px] text-[var(--color-primary)]">{item.value}</strong></div>))}</div>)}
        </div>
      )}
    </div>
  );
}