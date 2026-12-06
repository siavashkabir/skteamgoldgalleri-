"use server";

import { db } from "@/lib/db";

export type CouponActionState = {
  discount?: number;
  error?: string;
  code?: string;
};

export async function validateCoupon(
  _previous: CouponActionState,
  formData: FormData,
) {
  const code = String(formData.get("coupon") ?? "").trim().toUpperCase();
  const tenantId = String(formData.get("tenant_id") ?? "");
  const subtotal = Number(formData.get("subtotal") ?? 0);
  if (!code || !tenantId) return { error:"کد تخفیف را وارد کنید." };
  const result = await db.execute({
    sql:`SELECT code, type, value, expires_at, minimum_total, usage_limit, used_count, is_active
         FROM coupons WHERE tenant_id=? AND upper(code)=? LIMIT 1`,
    args:[tenantId, code],
  });
  const coupon = result.rows[0];
  if (!coupon || Number(coupon.is_active)!==1) return { error:"کد تخفیف معتبر نیست." };
  if (coupon.expires_at && new Date(String(coupon.expires_at)).getTime() < Date.now()) return { error:"این کد تخفیف منقضی شده است." };
  if (coupon.usage_limit !== null && Number(coupon.used_count)>=Number(coupon.usage_limit)) return { error:"ظرفیت استفاده از این کد تمام شده است." };
  if (subtotal < Number(coupon.minimum_total)) return { error:`حداقل مبلغ خرید برای این کد ${Number(coupon.minimum_total).toLocaleString("fa-IR")} تومان است.` };
  const discount = coupon.type==="percent"
    ? Math.min(subtotal, subtotal * Number(coupon.value)/100)
    : Math.min(subtotal, Number(coupon.value));
  return { code, discount };
}
