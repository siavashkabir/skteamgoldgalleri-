import { notFound } from "next/navigation";
import { getTenantAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import AnalyticsChart from "./analytics-chart";

export default async function AnalyticsPage() {
  const context = await getTenantAdminContext();
  if (context.role !== "super_admin" && !context.enabledModules.includes("analytics")) notFound();
  const [orders, views, top] = await Promise.all([
    db.execute({ sql:"SELECT total, created_at FROM orders WHERE tenant_id=? ORDER BY created_at DESC", args:[context.tenantId] }),
    db.execute({ sql:"SELECT count(*) AS count FROM page_views WHERE tenant_id=?", args:[context.tenantId] }).catch(() => ({rows:[{count:0}]})),
    db.execute({ sql:"SELECT oi.product_id, SUM(oi.quantity) AS qty FROM order_items oi JOIN orders o ON o.id=oi.order_id WHERE o.tenant_id=? GROUP BY oi.product_id ORDER BY qty DESC LIMIT 5", args:[context.tenantId] }),
  ]);
  const total = orders.rows.reduce((sum,row)=>sum+Number(row.total||0),0);
  const chart = orders.rows.slice(0,30).reverse().map((row,index)=>({date:String(row.created_at??"").slice(5,10)||String(index+1),amount:Number(row.total||0)}));
  return (
    <section>
      <h1 className="text-2xl font-semibold sm:text-3xl">آمار و تحلیل فروشگاه</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label="فروش کل" value={`${total.toLocaleString("fa-IR")} تومان`} />
        <Stat label="تعداد سفارش‌ها" value={orders.rows.length.toLocaleString("fa-IR")} />
        <Stat label="بازدیدها" value={String(views.rows[0]?.count??0)} />
      </div>
      <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#171716] p-5"><h2 className="mb-5 font-semibold">روند درآمد</h2><AnalyticsChart data={chart}/></div>
      <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#171716] p-5"><h2 className="mb-4 font-semibold">پرفروش‌ترین محصولات</h2>{top.rows.map((row)=><p className="border-b border-white/[0.05] py-2 text-sm text-[#c5c1b6]" key={String(row.product_id)}>{String(row.product_id)} · {Number(row.qty).toLocaleString("fa-IR")} عدد</p>)}</div>
    </section>
  );
}

function Stat({label,value}:{label:string;value:string}) { return <div className="rounded-2xl border border-white/[0.08] bg-[#171716] p-5"><p className="text-xs text-[#969387]">{label}</p><p className="mt-2 text-xl font-semibold text-[var(--admin-primary,#d6ad56)]">{value}</p></div>; }
