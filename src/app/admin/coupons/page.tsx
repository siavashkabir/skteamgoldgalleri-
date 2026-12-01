import { notFound } from "next/navigation";
import { getTenantAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import { deleteCoupon, saveCoupon } from "./actions";

export default async function CouponsPage() {
  const context = await getTenantAdminContext();
  if (context.role !== "super_admin" && !context.enabledModules.includes("coupons")) notFound();
  const result = await db.execute({
    sql:"SELECT id, code, type, value, expires_at, minimum_total, usage_limit, used_count, is_active FROM coupons WHERE tenant_id=? ORDER BY created_at DESC",
    args:[context.tenantId],
  });
  return (
    <section>
      <h1 className="text-2xl font-semibold">کدهای تخفیف</h1>
      <form action={saveCoupon} className="mt-6 grid gap-3 rounded-2xl border border-white/[0.08] bg-[#171716] p-5 sm:grid-cols-2">
        <input name="code" required placeholder="مثلاً OFF20" className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm" />
        <select name="type" className="rounded-xl border border-white/10 bg-[#10100f] px-4 py-3 text-sm"><option value="percent">درصدی</option><option value="fixed">مبلغ ثابت</option></select>
        <input name="value" required min="1" step="0.01" type="number" placeholder="مقدار تخفیف" className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm" />
        <input name="minimum_total" min="0" step="1000" type="number" placeholder="حداقل مبلغ خرید" className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm" />
        <input name="expires_at" type="datetime-local" className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm" />
        <input name="usage_limit" min="0" type="number" placeholder="حد مجاز استفاده (۰ نامحدود)" className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm" />
        <button className="rounded-xl bg-[#d6ad56] px-5 py-3 text-sm font-semibold text-[#151514] sm:col-span-2 sm:justify-self-end" type="submit">ساخت کد تخفیف</button>
      </form>
      <div className="mt-6 space-y-3">
        {result.rows.map((row) => (
          <article className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.08] p-5" key={String(row.id)}>
            <div><p className="font-mono font-semibold text-[var(--admin-primary,#d6ad56)]">{String(row.code)}</p><p className="mt-1 text-xs text-[#969387]">{row.type==="percent"?`${row.value}٪`:`${Number(row.value).toLocaleString("fa-IR")} تومان`} · حداقل {Number(row.minimum_total).toLocaleString("fa-IR")} تومان · استفاده {String(row.used_count)}</p></div>
            <form action={deleteCoupon}><input name="id" type="hidden" value={String(row.id)} /><button className="rounded-lg border border-red-400/20 px-3 py-2 text-xs text-red-300" type="submit">حذف</button></form>
          </article>
        ))}
      </div>
    </section>
  );
}
