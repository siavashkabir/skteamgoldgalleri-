"use client";

import { useState } from "react";
import { useTerminology } from "@/config/terminology-context";
import type {
  StorefrontProduct,
  StorefrontStore,
} from "@/lib/storefront-types";
import { useCart } from "./storefront-provider";
import { useLiveProductPrice } from "./use-live-product-price";

export default function AddToCartButton({
  product,
  store,
}: {
  product: StorefrontProduct;
  store: StorefrontStore;
}) {
  const { addItem } = useCart();
  const t = useTerminology();
  const [added, setAdded] = useState(false);
  const live = useLiveProductPrice(product, store);
  const available =
    live.price !== null &&
    Number.isFinite(live.price) &&
    live.price > 0;

  return (
    <button
      className="w-full rounded-xl bg-[var(--color-primary)] px-5 py-3.5 text-sm font-semibold text-[var(--color-bg)] transition hover:bg-[var(--color-primary)] disabled:cursor-not-allowed disabled:opacity-50"
      disabled={!available}
      onClick={() => {
        addItem({ ...product, price: live.price }, store.id, store.slug);
        setAdded(true);
        window.setTimeout(() => setAdded(false), 1800);
      }}
      type="button"
    >
      {available ? (added ? t("addedToCart") : t("addToCart")) : t("priceUnavailable")}
    </button>
  );
}
