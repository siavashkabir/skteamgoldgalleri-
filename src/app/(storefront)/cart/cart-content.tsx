"use client";

import Image from "next/image";
import Link from "next/link";
import { DEFAULT_STORE_SLUG } from "@/lib/storefront-types";
import { continueToCheckout } from "../checkout/actions";
import { useCart, type CartItem } from "../storefront-provider";
import { useTerminology } from "@/config/terminology-context";
import { useActionState, useEffect } from "react";
import { validateCoupon, type CouponActionState } from "./coupon-actions";
import { useMarketPrice } from "../market-price-context";

export default function CartContent({ domainSlug }: { domainSlug?: string }) {
  const {
    items,
    itemCount,
    totalWeight,
    removeItem,
    setQuantity,
  } = useCart();
  const { price } = useMarketPrice();
  const liveItems = items.map((item) => {
    const unitPrice =
      price?.reliable &&
      (price.eighteenKPrice ?? 0) > 0 &&
      item.weight !== null &&
      item.weight > 0
        ? Math.round(
            (price.eighteenKPrice ?? 0) *
              item.weight *
              (1 + (item.laborPercentage ?? 0) / 100),
          )
        : item.price;
    return { ...item, price: unitPrice };
  });
  const totalPrice = liveItems.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );
  const t = useTerminology();
  const [couponState, couponAction, couponPending] = useActionState(
    validateCoupon,
    {} as CouponActionState,
  );
  const tenantId = items[0]?.tenantId ?? "";
  useEffect(() => {
    if (couponState.code) {
      localStorage.setItem("checkout_coupon", couponState.code);
    }
  }, [couponState.code]);

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
      <p className="text-xs font-medium text-[var(--color-primary)]">{t("yourCart")}</p>
      <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">مرور سفارش</h1>
      <p className="mt-2 text-sm text-[var(--color-muted)]">
        {itemCount.toLocaleString("fa-IR")} {t("itemsInCart")}
      </p>

      {items.length ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
          <section className="divide-y divide-[var(--color-border)]/[0.07] rounded-2xl border border-[var(--color-border)]/[0.07] bg-[var(--color-surface)] px-4 sm:px-6">
            {liveItems.map((item) => (
              <article
                className="flex gap-4 py-5 sm:gap-5"
                key={`${item.tenantId}-${item.productId}`}
              >
                <Link
                  className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[var(--color-surface)] sm:h-28 sm:w-28"
                  href={cartProductHref(item, domainSlug)}
                >
                  {item.imageUrl ? (
                    <Image
                      alt={item.name}
                      className="object-cover"
                      fill
                      sizes="112px"
                      src={item.imageUrl}
                      unoptimized
                    />
                  ) : (
                    <span className="flex h-full items-center justify-center text-4xl text-[var(--color-primary)]/70">
                      ◈
                    </span>
                  )}
                </Link>
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <Link
                      className="line-clamp-1 text-sm font-semibold hover:text-[var(--color-primary)]"
                      href={cartProductHref(item, domainSlug)}
                    >
                      {item.name}
                    </Link>
                    <p className="mt-1.5 text-xs text-[var(--color-muted)]">
                      {item.weight === null
                        ? "وزن ثبت نشده"
                        : `${item.weight.toLocaleString("fa-IR")} گرم`}
                    </p>
                    <p className="mt-2 text-sm font-medium text-[var(--color-primary)]">
                      {formatPrice(item.price)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                    <div className="flex items-center rounded-lg border border-[var(--color-border)]/[0.09]">
                      <button
                        aria-label="کاهش تعداد"
                        className="px-3 py-1.5 text-[var(--color-muted)] hover:text-[var(--color-primary)]"
                        onClick={() =>
                          item.quantity === 1
                            ? removeItem(item.productId)
                            : setQuantity(item.productId, item.quantity - 1)
                        }
                        type="button"
                      >
                        −
                      </button>
                      <span className="min-w-8 text-center text-xs tabular-nums">
                        {item.quantity.toLocaleString("fa-IR")}
                      </span>
                      <button
                        aria-label="افزایش تعداد"
                        className="px-3 py-1.5 text-[var(--color-muted)] hover:text-[var(--color-primary)]"
                        disabled={item.quantity >= 20}
                        onClick={() =>
                          setQuantity(item.productId, item.quantity + 1)
                        }
                        type="button"
                      >
                        +
                      </button>
                    </div>
                    <button
                      className="text-xs text-[var(--color-muted)] transition hover:text-red-300"
                      onClick={() => removeItem(item.productId)}
                      type="button"
                    >
                      {t("removeProduct")}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </section>

          <aside className="h-fit rounded-2xl border border-[var(--color-primary)]/15 bg-[var(--color-surface)] p-5 sm:p-6">
            <h2 className="text-base font-semibold">خلاصه سفارش</h2>
            <div className="mt-5 space-y-3 border-b border-[var(--color-border)]/[0.07] pb-5 text-sm">
              <SummaryLine label={`تعداد ${t("products")}`} value={itemCount.toLocaleString("fa-IR")} />
              {totalWeight > 0 ? (
                <SummaryLine
                  label="وزن کل"
                  value={`${totalWeight.toLocaleString("fa-IR")} گرم`}
                />
              ) : null}
            </div>
            <div className="flex items-center justify-between gap-3 py-5">
              <span className="text-sm text-[var(--color-muted)]">جمع کل</span>
              <span className="text-base font-semibold text-[var(--color-primary)]">
                {formatPrice(Math.max(0, totalPrice-(couponState.discount??0)))}
              </span>
            </div>
            <form action={couponAction} className="mb-4 space-y-2">
              <input name="tenant_id" type="hidden" value={tenantId} />
              <input name="subtotal" type="hidden" value={totalPrice} />
              <div className="flex gap-2">
                <input name="coupon" placeholder="کد تخفیف" className="min-w-0 flex-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm" />
                <button disabled={couponPending} className="rounded-xl border border-[var(--color-primary)]/30 px-3 text-xs text-[var(--color-primary)]" type="submit">اعمال</button>
              </div>
              {couponState.error ? <p className="text-xs text-red-300">{couponState.error}</p> : null}
              {couponState.code ? <p className="text-xs text-emerald-300">کد {couponState.code} اعمال شد · تخفیف {formatPrice(couponState.discount??0)}</p> : null}
            </form>
            <form action={continueToCheckout}>
              <button
                className="block w-full rounded-xl bg-[var(--color-primary)] px-4 py-3 text-center text-sm font-semibold text-[var(--color-bg)] transition hover:bg-[var(--color-primary)]"
                type="submit"
              >
                ادامه و ثبت سفارش
              </button>
            </form>
            <Link
              className="mt-4 block text-center text-xs text-[var(--color-muted)] hover:text-[var(--color-primary)]"
              href={domainSlug === items[0].tenantSlug ? "/" : `/${encodeURIComponent(items[0].tenantSlug)}`}
            >
              بازگشت به فروشگاه
            </Link>
          </aside>
        </div>
      ) : (
        <section className="mt-8 rounded-2xl border border-[var(--color-border)]/[0.07] bg-[var(--color-surface)] px-5 py-16 text-center">
          <span className="text-4xl text-[var(--color-primary)]/70" aria-hidden="true">
            ◇
          </span>
          <h2 className="mt-4 text-lg font-semibold">{t("cartEmpty")}</h2>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            برای شروع، {t("products")} را ببینید.
          </p>
          <Link
            className="mt-6 inline-flex rounded-xl bg-[var(--color-primary)] px-5 py-3 text-sm font-semibold text-[var(--color-bg)] hover:bg-[var(--color-primary)]"
            href={domainSlug ? "/" : `/${DEFAULT_STORE_SLUG}`}
          >
            {t("backToCatalog")}
          </Link>
        </section>
      )}
    </div>
  );
}

function SummaryLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 text-xs">
      <span className="text-[var(--color-muted)]">{label}</span>
      <span className="text-[var(--color-muted)]">{value}</span>
    </div>
  );
}

function formatPrice(value: number): string {
  return `${value.toLocaleString("fa-IR")} تومان`;
}

function cartProductHref(item: CartItem, domainSlug?: string): string {
  const productPath = `/products/${encodeURIComponent(item.productId)}`;
  return domainSlug === item.tenantSlug
    ? productPath
    : `/${encodeURIComponent(item.tenantSlug)}${productPath}`;
}
