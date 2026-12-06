"use client";

import type { StorefrontProduct, StorefrontStore } from "@/lib/storefront-types";
import { useLiveProductPrice } from "./use-live-product-price";

export default function ProductPrice({
  product,
  store,
}: {
  product: StorefrontProduct;
  store: StorefrontStore;
}) {
  const live = useLiveProductPrice(product, store);
  if (live.price === null) {
    return (
      <p className="mt-7 text-lg font-semibold text-[var(--color-muted)]">
        {live.isWaitingForPrice ? "در انتظار نرخ معتبر بازار" : "قیمت استعلام شود"}
      </p>
    );
  }
  return (
    <p className="mt-7 text-2xl font-semibold text-[var(--color-primary)]">
      {formatPrice(live.price)}
    </p>
  );
}

function formatPrice(value: number) {
  return `${Math.round(value).toLocaleString("fa-IR")} تومان`;
}
