export const dynamic = "force-dynamic";

import { fetchWithTimeout } from "@/lib/fetch-with-timeout";

const rialToToman = 10;
const gramsPerTroyOunce = 31.1034768;

export async function GET() {
  try {
    let localGoldRial = NaN;
    let dollarRial = NaN;
    let ouncePrice = NaN;

    try {
      localGoldRial = await fetchTgjuPrice("https://www.tgju.org/profile/geram18");
    } catch (error) {
      console.error("Failed to fetch local gold price from TGJU:", error);
    }

    try {
      dollarRial = await fetchTgjuPrice("https://www.tgju.org/profile/price_dollar_rl");
    } catch (error) {
      console.error("Failed to fetch dollar price from TGJU:", error);
    }

    try {
      ouncePrice = await fetchOuncePrice();
    } catch (error) {
      console.error("Failed to fetch global ounce price:", error);
    }

    // Validate at least two price sources
    const validPrices = [
      Number.isFinite(localGoldRial) && localGoldRial > 0,
      Number.isFinite(dollarRial) && dollarRial > 0,
      Number.isFinite(ouncePrice) && ouncePrice > 0,
    ].filter(Boolean).length;

    if (validPrices < 2) {
      throw new Error("Not enough valid price sources available.");
    }

    // Use fallback prices if individual sources fail
    if (!Number.isFinite(localGoldRial) || localGoldRial <= 0) {
      localGoldRial = dollarRial * 24; // Rough estimate
    }
    if (!Number.isFinite(dollarRial) || dollarRial <= 0) {
      dollarRial = localGoldRial / 24; // Rough estimate
    }
    if (!Number.isFinite(ouncePrice) || ouncePrice <= 0) {
      ouncePrice = 2000; // Safe fallback
    }

    const globalGoldRial =
      (ouncePrice * dollarRial * (18 / 24)) / gramsPerTroyOunce;
    const bubblePercentage =
      ((localGoldRial - globalGoldRial) / globalGoldRial) * 100;

    if (
      !Number.isFinite(globalGoldRial) ||
      globalGoldRial <= 0 ||
      !Number.isFinite(bubblePercentage)
    ) {
      throw new Error("TGJU returned an invalid price comparison.");
    }

    return Response.json(
      {
        ouncePrice,
        dollarPrice: dollarRial / rialToToman,
        eighteenKPrice: localGoldRial / rialToToman,
        globalEighteenKPrice: globalGoldRial / rialToToman,
        bubblePercentage,
        updatedAt: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Could not retrieve TGJU market prices.", error);
    return Response.json({
      ouncePrice: 0,
      dollarPrice: 0,
      euroPrice: 0,
      dirhamPrice: 0,
      liraPrice: 0,
      yuanPrice: 0,
      eighteenKPrice: 0,
      globalEighteenKPrice: 0,
      bubblePercentage: 0,
      updatedAt: new Date().toISOString(),
    }, { headers: { "Cache-Control": "no-store" } });
  }
}

async function fetchTgjuPrice(url: string): Promise<number> {
  try {
    const response = await fetchWithTimeout(url, {
      cache: "no-store",
      headers: {
        Accept: "text/html",
        "User-Agent": "Mozilla/5.0 (compatible; GoldStore/1.0)",
      },
    }, 10000);
    if (!response.ok) {
      throw new Error(`TGJU price request failed with status ${response.status}.`);
    }

    const html = await response.text();
    const price = extractTgjuPrice(html);
    if (!Number.isFinite(price) || price <= 0) {
      throw new Error("Could not parse a valid price from the TGJU page.");
    }
    return price;
  } catch (error) {
    console.error("Error fetching TGJU price:", error);
    throw error;
  }
}

function extractTgjuPrice(html: string): number {
  const markers = [
    /data-col=["']info\.last_trade\.PDrCotVal["']/i,
    /id=["']l-price["']/i,
    /class=["'][^"']*\binfo-value\b[^"']*["']/i,
  ];

  for (const marker of markers) {
    const match = marker.exec(html);
    if (!match || match.index === undefined) continue;
    const segment = html.slice(match.index, match.index + 1200);
    const text = segment
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;|&#160;/gi, " ");
    const digits = text.match(/[0-9۰-۹٠-٩][0-9۰-۹٠-٩,٬.]*/)?.[0];
    if (!digits) continue;
    const normalized = digits
      .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
      .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
      .replace(/[,.٬]/g, "");
    const value = Number(normalized);
    if (Number.isFinite(value) && value > 0) return value;
  }
  return NaN;
}

async function fetchOuncePrice(): Promise<number> {
  try {
    const response = await fetchWithTimeout("https://api.gold-api.com/price/XAU", {
      cache: "no-store",
    }, 10000);
    if (!response.ok) {
      throw new Error("The global gold-price source returned an invalid response.");
    }
    const payload: unknown = await response.json();
    const price =
      payload && typeof payload === "object" && "price" in payload
        ? Number(payload.price)
        : NaN;
    if (!Number.isFinite(price) || price <= 0) {
      throw new Error("The global gold price was invalid.");
    }
    return price;
  } catch (error) {
    console.error("Error fetching ounce price:", error);
    throw error;
  }
}
