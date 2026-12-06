import { getMarketPrices } from "@/lib/market-prices";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const tenantId = new URL(request.url).searchParams.get("tenant") || undefined;
  const prices = await getMarketPrices(tenantId);
  return Response.json(prices, {
    status: prices.reliable ? 200 : 503,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}
