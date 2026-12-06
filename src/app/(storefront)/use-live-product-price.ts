"use client";

import { useMarketPrice } from "./market-price-context";
import type { StorefrontProduct, StorefrontStore } from "@/lib/storefront-types";

export function useLiveProductPrice(
  product: StorefrontProduct,
  store: StorefrontStore,
) {
  const { price } = useMarketPrice();
  const isGold =
    store.enabledModules.includes("gold_prices") &&
    product.weight !== null &&
    product.weight > 0;
  const labor = product.laborPercentage ?? 0;
  const livePrice =
    isGold && price?.reliable && (price.eighteenKPrice ?? 0) > 0
      ? (price.eighteenKPrice ?? 0) * product.weight! * (1 + labor / 100)
      : null;

  return {
    price:
      isGold
        ? livePrice
        : product.price,
    isWaitingForPrice:
      isGold && (!price?.reliable || (price.eighteenKPrice ?? 0) <= 0),
  };
}
