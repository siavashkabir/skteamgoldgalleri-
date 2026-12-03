import "server-only";

import { db } from "@/lib/db";
import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

export type MarketPriceItem = {
  value: number;
  observedAt: string;
  stale: boolean;
  source: string;
  error?: string;
};

export type MarketPrices = {
  items: Record<string, MarketPriceItem>;
  updatedAt: string;
  reliable: boolean;
  eighteenKPrice?: number;
  dollarPrice?: number;
  euroPrice?: number;
  dirhamPrice?: number;
  liraPrice?: number;
  yuanPrice?: number;
  ouncePrice?: number;
  bubblePercentage?: number;
};

const rialToToman = 10;
const gramsPerTroyOunce = 31.1034768;
const definitions = {
  USD: { path: "price_dollar_rl", maxAge: 6 * 60 * 60_000 },
  EUR: { path: "price_eur", maxAge: 6 * 60 * 60_000 },
  AED: { path: "price_aed", maxAge: 6 * 60 * 60_000 },
  TRY: { path: "price_try", maxAge: 6 * 60 * 60_000 },
  CNY: { path: "price_cny", maxAge: 6 * 60 * 60_000 },
  "18K": { path: "geram18", maxAge: 30 * 60_000 },
} as const;

export async function getMarketPrices(tenantId?: string): Promise<MarketPrices> {
  const keys = Object.keys(definitions) as Array<keyof typeof definitions>;
  const overrides = tenantId ? await loadOverrides(tenantId) : {};
  const settled = await Promise.allSettled(
    keys.map(async (key) => {
      const live = await fetchItem(key);
      return [key, live] as const;
    }),
  );
  const items: Record<string, MarketPriceItem> = {};
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index];
    const result = settled[index];
    if (result.status === "fulfilled") {
      const [, value] = result.value;
      items[key] = value;
      await cacheValue(key, value).catch((error) =>
        console.error("market_price_cache_write_failed", { key, error }),
      );
      continue;
    }
    const cached = await loadCached(key);
    const error = errorMessage(result.reason);
    console.error("market_price_fetch_failed", {
      key,
      error,
      sources: [`https://www.tgju.org/profile/${definitions[key].path}`],
    });
    if (cached) {
      items[key] = {
        ...cached,
        stale: Date.now() - Date.parse(cached.observedAt) > definitions[key].maxAge,
        error,
      };
    } else {
      items[key] = {
        value: 0,
        observedAt: new Date(0).toISOString(),
        stale: true,
        source: "unavailable",
        error,
      };
    }
  }
  for (const [key, value] of Object.entries(overrides)) {
    items[key] = {
      value,
      observedAt: new Date().toISOString(),
      stale: false,
      source: "manual",
    };
  }
  const ounce = await fetchXau().catch(async (error) => {
    console.error("market_price_fetch_failed", {
      key: "XAU",
      error: errorMessage(error),
      sources: ["https://api.gold-api.com/price/XAU"],
    });
    return (await loadCached("XAU"))?.value ?? 0;
  });
  if (ounce > 0 && !overrides.XAU) {
    const item = {
      value: ounce,
      observedAt: new Date().toISOString(),
      stale: false,
      source: "gold-api",
    };
    items.XAU = item;
    await cacheValue("XAU", item).catch(() => undefined);
  }
  const dollar = items.USD?.value ?? 0;
  const local18k = items["18K"]?.value ?? 0;
  const global18k =
    ounce > 0 && dollar > 0
      ? ((ounce * dollar * rialToToman * 18) / 24) / gramsPerTroyOunce
      : 0;
  const sale18k = local18k ? Math.max(local18k, global18k) : global18k;
  if (sale18k > 0) {
    const base = items["18K"];
    items["18K"] = {
      value: sale18k,
      observedAt: base?.observedAt ?? new Date().toISOString(),
      stale: Boolean(base?.stale),
      source: base?.source ?? "calculated",
    };
  }
  items.BUBBLE = {
    value: global18k > 0 ? ((local18k - global18k) / global18k) * 100 : 0,
    observedAt: items["18K"]?.observedAt ?? new Date().toISOString(),
    stale: Boolean(items["18K"]?.stale || items.USD?.stale),
    source: "calculated",
  };
  const validDates = Object.values(items)
    .map((item) => Date.parse(item.observedAt))
    .filter(Number.isFinite);
  return {
    items,
    updatedAt: new Date(validDates.length ? Math.min(...validDates) : Date.now()).toISOString(),
    reliable: Object.values(items).some((item) => item.value > 0),
    eighteenKPrice: items["18K"]?.value || undefined,
    dollarPrice: items.USD?.value || undefined,
    euroPrice: items.EUR?.value || undefined,
    dirhamPrice: items.AED?.value || undefined,
    liraPrice: items.TRY?.value || undefined,
    yuanPrice: items.CNY?.value || undefined,
    ouncePrice: items.XAU?.value || undefined,
    bubblePercentage: items.BUBBLE?.value,
  };
}

export function getPurchasePrice(
  prices: MarketPrices,
  key = "18K",
): number | null {
  const item = prices.items[key];
  if (!item || item.value <= 0 || item.stale) return null;
  return item.value;
}

async function fetchItem(key: keyof typeof definitions) {
  const urls = [
    `https://www.tgju.org/profile/${definitions[key].path}`,
    `https://tgju.org/profile/${definitions[key].path}`,
  ];
  let lastError: unknown;
  let raw = 0;
  let source = "";
  for (const url of urls) {
    try {
      const response = await fetchWithTimeout(url, {
        cache: "no-store",
        headers: {
          Accept: "text/html",
          "User-Agent": "Mozilla/5.0 (compatible; StorefrontPrices/2.0)",
        },
      }, 8000);
      if (!response.ok) throw new Error(`${url} returned ${response.status}`);
      const html = await response.text();
      raw = extractPrice(html);
      if (!Number.isFinite(raw) || raw <= 0) {
        throw new Error(`${url} had no valid price`);
      }
      source = url;
      break;
    } catch (error) {
      lastError = error;
      console.warn("market_price_source_failed", {
        key,
        source: url,
        error: errorMessage(error),
      });
    }
  }
  if (!raw) throw lastError ?? new Error(`No source available for ${key}`);
  return {
    value: key === "18K" ? raw / rialToToman : raw / rialToToman,
    observedAt: new Date().toISOString(),
    stale: false,
    source,
  } satisfies MarketPriceItem;
}

async function fetchXau() {
  const sources = [
    async () => {
      const response = await fetchWithTimeout(
        "https://api.gold-api.com/price/XAU",
        { cache: "no-store" },
        8000,
      );
      if (!response.ok) throw new Error(`gold-api returned ${response.status}`);
      const payload = (await response.json()) as { price?: unknown };
      return Number(payload.price);
    },
    async () => {
      const response = await fetchWithTimeout(
        "https://api.metals.live/v1/spot/gold",
        { cache: "no-store" },
        8000,
      );
      if (!response.ok) throw new Error(`metals.live returned ${response.status}`);
      const payload = (await response.json()) as unknown;
      return Array.isArray(payload) ? Number(payload[0]?.[1] ?? payload[0]?.gold) : NaN;
    },
  ];
  let lastError: unknown;
  for (const source of sources) {
    try {
      const value = await source();
      if (Number.isFinite(value) && value > 0) return value;
      lastError = new Error("source returned an invalid gold price");
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function extractPrice(html: string): number {
  const patterns = [
    /data-col=["']info\.last_trade\.PDrCotVal["'][^>]*>([^<]+)/i,
    /id=["']l-price["'][^>]*>([^<]+)/i,
    /class=["'][^"']*\binfo-value\b[^"']*["'][^>]*>([^<]+)/i,
  ];
  for (const pattern of patterns) {
    const text = html.match(pattern)?.[1];
    if (!text) continue;
    const normalized = text
      .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
      .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
      .replace(/[^\d]/g, "");
    const value = Number(normalized);
    if (value > 0) return value;
  }
  return 0;
}

async function cacheValue(key: string, item: MarketPriceItem) {
  await db.execute({
    sql: `INSERT INTO market_prices (key, value, observed_at)
          VALUES (?, ?, ?)
          ON CONFLICT(key) DO UPDATE SET
            value = excluded.value,
            observed_at = excluded.observed_at`,
    args: [key, item.value, item.observedAt],
  });
}

async function loadCached(key: string): Promise<MarketPriceItem | null> {
  try {
    const result = await db.execute({
      sql: "SELECT value, observed_at FROM market_prices WHERE key = ?",
      args: [key],
    });
    const row = result.rows[0];
    return row
      ? {
          value: Number(row.value),
          observedAt: String(row.observed_at),
          stale: false,
          source: "cache",
        }
      : null;
  } catch (error) {
    console.error("market_price_cache_read_failed", { key, error });
    return null;
  }
}

async function loadOverrides(tenantId: string) {
  try {
    const result = await db.execute({
      sql: "SELECT key, value FROM market_price_overrides WHERE tenant_id = ?",
      args: [tenantId],
    });
    return Object.fromEntries(
      result.rows.flatMap((row) => {
        const value = Number(row.value);
        return Number.isFinite(value) && value > 0
          ? [[String(row.key), value]]
          : [];
      }),
    ) as Record<string, number>;
  } catch (error) {
    console.error("market_price_overrides_failed", { tenantId, error });
    return {};
  }
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
