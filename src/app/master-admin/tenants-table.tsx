import Link from "next/link";
import { DEFAULT_STORE_SLUG, DEFAULT_TENANT_ID } from "@/lib/storefront-types";
import type { ThemeSettings } from "@/lib/theme-settings";
import type { TenantModule } from "@/lib/tenant-modules";
import { impersonateTenant } from "./actions";
import EditTenantDialog from "./edit-tenant-dialog";

export type TenantTableRow = {
  id: string;
  name: string;
  domain: string | null;
  ownerEmail: string;
  templateId: "luxury" | "minimal" | "classic" | "medical" | "tourism" | "corporate";
  businessType: string;
  enabledModules: TenantModule[];
  kycData: Record<string, string>;
  createdAt: string;
  description: string;
  logoUrl: string;
  heroTitle: string;
  heroSubtitle: string;
  phoneNumbers: string;
  addressText: string;
  locationUrl: string;
  instagramUrl: string;
  telegramUrl: string;
  whatsappUrl: string;
  tomanRate: string;
  themeSettings: ThemeSettings;
  status: "active" | "trial" | "suspended";
  expiryDate: string;
};

type Props = {
  tenants?: TenantTableRow[];
};

function statusLabel(status: TenantTableRow["status"]): { text: string; className: string } {
  if (status === "active") return { text: "فعال", className: "bg-emerald-500/10 text-emerald-400" };
  if (status === "trial") return { text: "آزمایشی", className: "bg-amber-500/10 text-amber-400" };
  return { text: "تعلیق", className: "bg-red-500/10 text-red-400" };
}

/**
 * نشانی فروشگاه، مستقل از دامنه: فروشگاه پیش‌فرض با /skteam و بقیه با شناسه باز می‌شوند.
 */
function storePath(tenant: TenantTableRow): string {
  return tenant.id.toLowerCase() === DEFAULT_TENANT_ID
    ? `/${DEFAULT_STORE_SLUG}`
    : `/${tenant.id}`;
}

export function TenantsTable({ tenants = [] }: Props) {
  return (
    <section className="mb-8">
      <h2 className="mb-3 text-base font-semibold">فروشگاه‌ها</h2>
      <p className="mb-3 text-xs text-[#929085]">
        برای تغییر نام، دامنه، مالک، تنظیمات و ظاهر هر فروشگاه از «ویرایش و تنظیم دامنه» و برای مدیریت محتوای آن فروشگاه از «ورود به پنل فروشگاه» استفاده کنید.
      </p>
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
                <th className="px-4 py-3 text-right">عملیات</th>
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
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <EditTenantDialog tenant={t} />
                        <form action={impersonateTenant}>
                          <input name="tenant_id" type="hidden" value={t.id} />
                          <button
                            className="rounded-lg border border-[#d6ad56]/30 px-3 py-2 text-xs text-[#e2c16d] transition hover:bg-[#d6ad56]/10"
                            type="submit"
                          >
                            ورود به پنل فروشگاه
                          </button>
                        </form>
                        <Link
                          className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#9c9a90] transition hover:bg-white/[0.06]"
                          href={storePath(t)}
                          rel="noreferrer"
                          target="_blank"
                        >
                          نمایش فروشگاه
                        </Link>
                        {t.domain ? (
                          <a
                            className="rounded-lg border border-white/10 px-3 py-2 text-xs text-[#9c9a90] transition hover:bg-white/[0.06]"
                            href={`https://${t.domain}`}
                            rel="noreferrer"
                            target="_blank"
                          >
                            دامنه اختصاصی
                          </a>
                        ) : null}
                      </div>
                    </td>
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
