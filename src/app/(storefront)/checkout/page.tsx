"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { DEFAULT_STORE_SLUG } from "@/lib/storefront-types";
import { createMockOrder } from "./actions";
import { useCart } from "../storefront-provider";
import { useTerminology } from "@/config/terminology-context";

const initialState: { error?: string; orderNumber?: string } = {};

export default function CheckoutPage() {
  const { items, totalPrice, totalWeight, clearCart } = useCart();
  const t = useTerminology();
  const [state, action, pending] = useActionState(createMockOrder, initialState);
  const [couponCode] = useState(() =>
    typeof window === "undefined"
      ? ""
      : localStorage.getItem("checkout_coupon") ?? "",
  );
  const tenantIds = new Set(items.map((item) => item.tenantId));
  const canCheckout = items.length > 0 && tenantIds.size === 1;

  useEffect(() => {
    if (state.orderNumber) {
      clearCart();
    }
  }, [clearCart, state.orderNumber]);

  if (state.orderNumber) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16 text-center sm:px-8 sm:py-24">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-emerald-300/20 bg-emerald-300/[0.08] text-3xl text-emerald-300">
          ✓
        </span>
        <p className="mt-6 text-xs font-medium text-[var(--color-primary)]">
          سفارش شما ثبت شد
        </p>
        <h1 className="mt-2 text-2xl font-semibold">از خرید شما سپاسگزاریم</h1>
        <p className="mt-3 text-sm leading-7 text-[var(--color-muted)]">
          سفارش شما با موفقیت ثبت شد. برای هماهنگی و پرداخت، فروشگاه با شما
          تماس خواهد گرفت.
        </p>
        <p className="mt-5 inline-flex rounded-lg border border-[var(--color-border)]/[0.08] px-4 py-2 text-xs text-[var(--color-muted)]">
          کد سفارش: <span className="mr-2 font-mono text-[var(--color-primary)]">{state.orderNumber}</span>
        </p>
        <Link
          className="mx-auto mt-8 block w-fit rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-semibold text-[var(--color-bg)] hover:bg-[var(--color-primary)]"
          href={`/${DEFAULT_STORE_SLUG}`}
        >
          بازگشت به فروشگاه
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <p className="text-xs font-medium text-[var(--color-primary)]">مرحله پایانی</p>
      <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">اطلاعات ارسال</h1>
      <p className="mt-2 text-sm text-[var(--color-muted)]">
        فعلاً پرداخت آنلاین فعال نیست؛ پس از ثبت سفارش با شما هماهنگ می‌کنیم.
      </p>

      {!canCheckout ? (
        <div className="mt-8 rounded-2xl border border-[var(--color-border)]/[0.07] bg-[var(--color-surface)] px-5 py-12 text-center">
          <p className="text-sm text-[var(--color-muted)]">
            {items.length === 0
              ? `${t("cartEmpty")}.`
              : "ثبت هم‌زمان کالاهای چند فروشگاه امکان‌پذیر نیست؛ سبد را بررسی کنید."}
          </p>
          <Link
            className="mt-5 inline-flex text-sm text-[var(--color-primary)] hover:text-[var(--color-accent)]"
            href="/cart"
          >
            {t("backToCart")}
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_300px]">
          <form
            action={action}
            className="rounded-2xl border border-[var(--color-border)]/[0.07] bg-[var(--color-surface)] p-5 sm:p-7"
          >
            <input
              name="items"
              type="hidden"
              value={JSON.stringify(
                items.map(({ productId, quantity, tenantId }) => ({
                  productId,
                  quantity,
                  tenantId,
                })),
              )}
            />
            <input name="coupon_code" type="hidden" value={couponCode} />
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm text-[var(--color-muted)] sm:col-span-2">
                نام و نام خانوادگی
                <input
                  autoComplete="name"
                  className={inputClass}
                  maxLength={120}
                  name="customer_name"
                  required
                />
              </label>
              <label className="text-sm text-[var(--color-muted)]">
                شماره تماس
                <input
                  autoComplete="tel"
                  className={inputClass}
                  dir="ltr"
                  maxLength={25}
                  name="customer_phone"
                  required
                  type="tel"
                />
              </label>
              <label className="text-sm text-[var(--color-muted)]">
                شهر
                <input
                  autoComplete="address-level2"
                  className={inputClass}
                  maxLength={100}
                  name="shipping_city"
                  required
                />
              </label>
              <label className="text-sm text-[var(--color-muted)] sm:col-span-2">
                نشانی کامل
                <textarea
                  autoComplete="street-address"
                  className={`${inputClass} min-h-28 resize-y py-3 leading-7`}
                  maxLength={1000}
                  name="shipping_address"
                  required
                  rows={4}
                />
              </label>
              <label className="text-sm text-[var(--color-muted)]">
                کد پستی (اختیاری)
                <input
                  autoComplete="postal-code"
                  className={inputClass}
                  dir="ltr"
                  maxLength={15}
                  name="shipping_postal_code"
                />
              </label>
            </div>
            {state.error ? (
              <p
                aria-live="polite"
                className="mt-4 rounded-xl border border-red-400/20 bg-red-400/[0.07] px-4 py-3 text-sm text-red-200"
                role="alert"
              >
                {state.error}
              </p>
            ) : null}
            <button
              className="mt-6 w-full rounded-xl bg-[var(--color-primary)] px-5 py-3.5 text-sm font-semibold text-[var(--color-bg)] transition hover:bg-[var(--color-primary)] disabled:cursor-wait disabled:opacity-60"
              disabled={pending}
              type="submit"
            >
              {pending ? "در حال ثبت سفارش..." : "ثبت سفارش"}
            </button>
          </form>

          <aside className="h-fit rounded-2xl border border-[var(--color-primary)]/15 bg-[var(--color-surface)] p-5 sm:p-6">
            <h2 className="text-base font-semibold">خلاصه سفارش</h2>
            <div className="mt-4 space-y-3 border-b border-[var(--color-border)]/[0.07] pb-4">
              {items.map((item) => (
                <div
                  className="flex justify-between gap-3 text-xs"
                  key={`${item.tenantId}-${item.productId}`}
                >
                  <span className="line-clamp-1 text-[var(--color-muted)]">
                    {item.name} × {item.quantity.toLocaleString("fa-IR")}
                  </span>
                  <span className="shrink-0 text-[var(--color-muted)]">
                    {formatPrice(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex justify-between gap-3 text-sm">
              <span className="text-[var(--color-muted)]">جمع کل</span>
              <span className="font-semibold text-[var(--color-primary)]">
                {formatPrice(totalPrice)}
              </span>
            </div>
            <div className="mt-3 flex justify-between gap-3 text-sm">
              <span className="text-[var(--color-muted)]">وزن کل</span>
              <span className="text-[var(--color-muted)]">
                {totalWeight.toLocaleString("fa-IR")} گرم
              </span>
            </div>
            <p className="mt-4 text-[11px] leading-5 text-[var(--color-muted)]">
              هزینه ارسال و پرداخت نهایی پس از تماس فروشگاه اعلام می‌شود.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}

const inputClass =
  "mt-2 h-11 w-full rounded-xl border border-[var(--color-border)]/[0.09] bg-[var(--color-bg)] px-3 text-sm text-[var(--color-text)] outline-none focus:border-[var(--color-primary)]/60";

function formatPrice(value: number): string {
  return `${value.toLocaleString("fa-IR")} تومان`;
}
