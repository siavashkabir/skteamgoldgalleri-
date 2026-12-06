"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type MarketPrice = {
  ouncePrice?: number;
  dollarPrice?: number;
  euroPrice?: number;
  dirhamPrice?: number;
  liraPrice?: number;
  yuanPrice?: number;
  eighteenKPrice?: number;
  localEighteenKPrice?: number;
  globalEighteenKPrice?: number;
  bubblePercentage?: number;
  updatedAt: string;
  reliable: boolean;
  pricingPolicy?: string;
  items?: Record<
    string,
    { value: number; observedAt: string; stale: boolean; source: string }
  >;
};

type MarketPriceState = {
  price: MarketPrice | null;
  error: string | null;
};

const MarketPriceContext = createContext<MarketPriceState>({
  price: null,
  error: null,
});

export function MarketPriceProvider({
  children,
  tenantId,
}: {
  children: ReactNode;
  tenantId?: string;
}) {
  const [state, setState] = useState<MarketPriceState>({
    price: null,
    error: null,
  });

  useEffect(() => {
    let active = true;
    async function refreshPrice() {
      try {
        const response = await fetch(
          `/api/tgju?${new URLSearchParams({
            t: String(Date.now()),
            ...(tenantId ? { tenant: tenantId } : {}),
          })}`,
          {
          cache: "no-store",
          signal: AbortSignal.timeout(15000),
          },
        );
        const result: unknown = await response.json();
        if (!response.ok) {
          const message =
            result &&
            typeof result === "object" &&
            "error" in result &&
            typeof result.error === "string"
              ? result.error
              : "قیمت لحظه‌ای در دسترس نیست.";
          throw new Error(message);
        }
        if (!isMarketPrice(result)) {
          throw new Error("داده قیمت دریافتی معتبر نیست.");
        }
        if (active) setState({ price: result, error: null });
      } catch (caughtError) {
        if (active) {
          const fallbackPrice: MarketPrice = {
            ouncePrice: 0,
            dollarPrice: 0,
            eighteenKPrice: 0,
            globalEighteenKPrice: 0,
            bubblePercentage: 0,
            updatedAt: new Date().toISOString(),
            reliable: false,
          };
          setState({
            price: fallbackPrice,
            error:
              caughtError instanceof DOMException &&
              (caughtError.name === "TimeoutError" ||
                caughtError.name === "AbortError")
                ? "دریافت قیمت بازار به‌موقع انجام نشد؛ قیمت تازه تا لحظاتی دیگر دوباره دریافت می‌شود."
                : caughtError instanceof TypeError
                  ? "ارتباط با سرویس قیمت برقرار نشد؛ تا دریافت قیمت معتبر معامله انجام ندهید."
                  : caughtError instanceof Error
                    ? caughtError.message
                    : "قیمت لحظه‌ای در دسترس نیست.",
          });
        }
      }
    }

    void refreshPrice();
    const intervalId = window.setInterval(
      () => void refreshPrice(),
      30 * 1000,
    );
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [tenantId]);

  return (
    <MarketPriceContext.Provider value={state}>
      {children}
    </MarketPriceContext.Provider>
  );
}

export function useMarketPrice() {
  return useContext(MarketPriceContext);
}

function isMarketPrice(value: unknown): value is MarketPrice {
  if (
    typeof value === "object" &&
    value !== null
  ) {
    const candidate = value as Record<string, unknown>;
    const requiredNumbers = ["eighteenKPrice", "dollarPrice"];
    const optionalNumbers = [
      "euroPrice",
      "dirhamPrice",
      "liraPrice",
      "yuanPrice",
    ];

    return (
      requiredNumbers.every(
        (key) =>
          candidate[key] === undefined ||
          (typeof candidate[key] === "number" &&
            Number.isFinite(candidate[key])),
      ) &&
      optionalNumbers.every(
        (key) =>
          candidate[key] === undefined ||
          (typeof candidate[key] === "number" &&
            Number.isFinite(candidate[key])),
      ) &&
      typeof candidate.updatedAt === "string"
      && candidate.reliable === true &&
      typeof candidate.items === "object" &&
      candidate.items !== null
    );
  }

  return false;
}
