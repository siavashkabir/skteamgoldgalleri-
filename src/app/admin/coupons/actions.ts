"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { getTenantAdminContext } from "@/lib/admin-context";

export async function saveCoupon(formData: FormData) {
  const context = await getTenantAdminContext();
  if (context.role !== "super_admin" && !context.enabledModules.includes("coupons")) return;
  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const type = String(formData.get("type") ?? "");
  const value = Number(formData.get("value"));
  const minimum = Number(formData.get("minimum_total") ?? 0);
  const expires = String(formData.get("expires_at") ?? "").trim();
  const limit = Number(formData.get("usage_limit") ?? 0);
  if (!/^[A-Z0-9_-]{2,30}$/.test(code) || !["percent","fixed"].includes(type) || !Number.isFinite(value) || value <= 0) return;
  await db.execute({
    sql: `INSERT INTO coupons (id, tenant_id, code, type, value, expires_at, minimum_total, usage_limit)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [randomUUID(), context.tenantId, code, type, value, expires || null, Math.max(0, minimum), limit > 0 ? limit : null],
  });
  revalidatePath("/admin/coupons");
  revalidatePath("/cart");
}

export async function deleteCoupon(formData: FormData) {
  const context = await getTenantAdminContext();
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  await db.execute({ sql:"DELETE FROM coupons WHERE id=? AND tenant_id=?", args:[id, context.tenantId] });
  revalidatePath("/admin/coupons");
}
