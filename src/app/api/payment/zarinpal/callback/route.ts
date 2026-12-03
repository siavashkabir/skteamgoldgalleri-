import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getZarinpalBaseUrl } from "@/lib/zarinpal";

export async function GET(request: NextRequest) {
  try {
    const authority = request.nextUrl.searchParams.get("Authority");
    const status = request.nextUrl.searchParams.get("Status");
    const orderId = request.nextUrl.searchParams.get("order_id");
    if (!authority || !orderId) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    if (status !== "OK") {
      return NextResponse.redirect(new URL("/checkout", request.url));
    }
    const order = await db.execute({
      sql: "SELECT tenant_id, total FROM tenant_orders WHERE id=?",
      args: [orderId],
    });
    const row = order.rows[0];
    if (!row) return NextResponse.redirect(new URL("/", request.url));
    const settings = await db.execute({
      sql: "SELECT zarinpal_merchant_id FROM tenant_settings WHERE tenant_id=?",
      args: [String(row.tenant_id)],
    });
    const merchantId = settings.rows[0]?.zarinpal_merchant_id;
    if (!merchantId) return NextResponse.redirect(new URL("/checkout", request.url));
    
    try {
      const response = await fetch(`${getZarinpalBaseUrl()}/pg/v4/payment/verify.json`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchant_id: String(merchantId),
          amount: Math.round(Number(row.total)),
          authority,
        }),
      });
      const result = (await response.json()) as { data?: { code?: number } };
      if (result.data?.code === 100 || result.data?.code === 101) {
        await db.execute({
          sql: "UPDATE tenant_orders SET status='paid' WHERE id=? AND tenant_id=?",
          args: [orderId, row.tenant_id],
        });
      }
    } catch (paymentError) {
      console.error("Payment verification failed:", paymentError);
    }
    
    return NextResponse.redirect(new URL("/profile", request.url));
  } catch (error) {
    console.error("Error processing payment callback:", error);
    return NextResponse.redirect(new URL("/", request.url));
  }
}
