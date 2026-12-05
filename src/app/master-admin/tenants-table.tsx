export type TenantTableRow = {
  id: string;
  name: string;
  domain: string | null;
  ownerEmail: string;
  templateId: string;
  businessType: string;
  status: "active" | "trial" | "suspended";
  expiryDate: string;
  createdAt: string;
};

type Props = {
  tenants?: TenantTableRow[];
};

function statusLabel(status: TenantTableRow["status"]): { text: string; className: string } {
  if (status === "active") return { text: "فعال", className: "bg-emerald-500/10 text-emerald-400" };
  if (status === "trial") return { text: "آزمایشی", className: "bg-amber-500/10 text-amber-400" };
  return { text: "تعلیق", className: "bg-red-500/10 text-red-400" };
}

export function TenantsTable({ tenants = [] }: Props) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-base font-semibold">فروشگاه‌ها</h2>
      {tenants.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.07] bg-[#151514] p-8 text-center text-sm text-[#929085]">
          هنوز فروشگاهی ثبت نشده است.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.07] bg-[#151514]">
          <table className="min-w-full text-sm">
            <thead className="border-b border-white/[0.07] text-[11px] uppercase tracking-wider text-[#77766e]">
              <tr>
                <th className="px-4 py-3 text-right">نام</th>
                <th className="px-4 py-3 text-right">دامنه</th>
                <th className="px-4 py-3 text-right">مالک</th>
                <th className="px-4 py-3 text-right">قالب</th>
                <th className="px-4 py-3 text-right">وضعیت</th>
                <th className="px-4 py-3 text-right">انقضا</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {tenants.map((t) => {
                const status = statusLabel(t.status);
                return (
                  <tr key={t.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3 font-medium text-[#e9e5db]">{t.name}</td>
                    <td className="px-4 py-3 text-[#929085]">{t.domain ?? "—"}</td>
                    <td className="px-4 py-3 text-[#929085]">{t.ownerEmail || "—"}</td>
                    <td className="px-4 py-3 text-[#929085]">{t.templateId}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] ${status.className}`}>
                        {status.text}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#929085]">{t.expiryDate || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
