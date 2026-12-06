import { getDbClient } from "@/lib/db";

export const dynamic = "force-dynamic";

const ranges = {
  daily: { seconds: 86400, bucket: 3600 },
  weekly: { seconds: 7 * 86400, bucket: 86400 },
  monthly: { seconds: 30 * 86400, bucket: 86400 },
} as const;

export async function GET(request: Request) {
  const range = new URL(request.url).searchParams.get("range");
  if (range !== "daily" && range !== "weekly" && range !== "monthly") {
    return Response.json({ error: "بازه نمودار معتبر نیست." }, { status: 400 });
  }
  try {
    const db = await getDbClient();
    const now = Math.floor(Date.now() / 1000);
    const result = await db.execute({
      sql: `SELECT observed_at, price FROM gold_price_history
            WHERE observed_at >= ? AND observed_at <= ?
            ORDER BY observed_at ASC`,
      args: [now - ranges[range].seconds, now],
    });
    const samplesByBucket = new Map<
      number,
      { observedAt: number; price: number }
    >();
    for (const row of result.rows) {
      const observedAt = Number(row.observed_at);
      const price = Number(row.price);
      if (!Number.isFinite(observedAt) || !Number.isFinite(price) || price <= 0) {
        throw new Error("Stored gold price history is invalid.");
      }
      const bucket = Math.floor(observedAt / ranges[range].bucket);
      const previous = samplesByBucket.get(bucket);
      if (!previous || observedAt > previous.observedAt) {
        samplesByBucket.set(bucket, { observedAt, price });
      }
    }
    const samples = [...samplesByBucket.values()].sort(
      (left, right) => left.observedAt - right.observedAt,
    );
    return Response.json({ samples }, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Could not read gold price history.", error);
    return Response.json({ error: "تاریخچه قیمت در دسترس نیست." }, {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
