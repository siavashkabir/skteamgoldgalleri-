import Link from "next/link";
import { DEFAULT_STORE_SLUG, DEFAULT_TENANT_ID } from "@/lib/storefront-types";
import type { ThemeSettings } from "@/lib/theme-settings";
import type { TenantModule } from "@/lib/tenant-modules";
import AddTenantDialog from "./add-tenant-dialog";
import EditTenantDialog from "./edit-tenant-dialog";
import { StoreIcon } from "./master-icons";
import { impersonateTenant } from "./actions";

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

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
  }).format(new Date(`${value.replace(" ", "T")}Z`));
}

export function TenantsTable({ tenants = [] }: Props) {
  return (
    <section
      className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#171716]"
      id="tenants"
    >
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.07] px-5 py-5 sm:flex-row sm:items-center sm:px-6">
        <div>
          <h2 className="text-base font-semibold">فروشگاه‌ها</h2>
          <p className="mt-1.5 text-xs text-[#858378]">
            فهرست فروشگاه‌های ثبت‌شده در سامانه
          </p>
        </div>
        <span className="w-fit rounded-lg border border-white/[0.08] bg-white/[0.025] px-3 py-1.5 text-xs text-[#aaa79b]">
          {tenants.length.toLocaleString("fa-IR")} فروشگاه
        </span>
      </div>

      {tenants.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-right text-sm">
            <thead className="bg-white/[0.02] text-xs text-[#858378]">
              <tr>
                <th className="px-6 py-4 font-medium">نام فروشگاه</th>
                <th className="px-6 py-4 font-medium">دامنه</th>
                <th className="px-6 py-4 font-medium">تاریخ ثبت</th>
                <th className="px-6 py-4 font-medium">وضعیت</th>
                <th className="px-6 py-4 font-medium">شناسه</th>
                <th className="px-6 py-4 font-medium">سایت</th>
                <th className="px-6 py-4 font-medium">تنظیمات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.055]">
              {tenants.map((tenant) => (
                <tr
                  className="transition hover:bg-white/[0.018]"
                  key={tenant.id}
                >
                  <td className="px-6 py-4">
                    <span className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#d6ad56]/15 bg-[#d6ad56]/[0.07] text-sm font-semibold text-[#d6ad56]">
                        {tenant.name.slice(0, 1)}
                      </span>
                      <span className="font-medium text-[#e8e5dc]">
                        {tenant.name}
                        <span className="mt-1 block text-[11px] text-[#858378]" dir="ltr">
                          {tenant.ownerEmail}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td
                    className="px-6 py-4 text-left text-xs text-[#aaa79b]"
                    dir="ltr"
                  >
                    {tenant.domain || "—"}
                  </td>
                  <td className="px-6 py-4 text-xs text-[#aaa79b]">
                    {formatDate(tenant.createdAt)}
                  </td>
                  <td className="px-6 py-4 text-xs text-[#aaa79b]">
                    {tenant.status === "active"
                      ? "فعال"
                      : tenant.status === "trial"
                        ? "آزمایشی"
                        : "تعلیق‌شده"}
                  </td>
                  <td
                    className="px-6 py-4 font-mono text-[11px] text-[#77766e]"
                    dir="ltr"
                    title={tenant.id}
                  >
                    {tenant.id.slice(0, 8)}
                  </td>
                  <td className="px-6 py-4">
                    <Link
                      className="inline-flex whitespace-nowrap rounded-lg border border-[#d6ad56]/30 px-3 py-2 text-xs font-medium text-[#e2c16d] transition hover:bg-[#d6ad56]/[0.08] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e2bf70]"
                      href={`/${tenant.id === DEFAULT_TENANT_ID ? DEFAULT_STORE_SLUG : tenant.id}`}
                    >
                      مشاهده سایت
                    </Link>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <EditTenantDialog tenant={tenant} />
                      <form action={impersonateTenant}>
                        <input name="tenant_id" type="hidden" value={tenant.id} />
                        <button
                          className="whitespace-nowrap rounded-lg border border-emerald-400/20 px-3 py-2 text-xs text-emerald-200 transition hover:bg-emerald-400/[0.08]"
                          type="submit"
                        >
                          ورود به پنل فروشگاه
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="flex flex-col items-center px-6 py-16 text-center">
          <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#d6ad56]/15 bg-[#d6ad56]/[0.07] text-[#d6ad56]">
            <StoreIcon />
          </span>
          <h3 className="text-sm font-semibold text-[#e8e5dc]">
            هنوز فروشگاهی ثبت نشده است
          </h3>
          <p className="mt-2 max-w-sm text-xs leading-6 text-[#858378]">
            اولین فروشگاه را اضافه کنید تا مدیریت آن را از این پنل آغاز کنید.
          </p>
          <div className="mt-5">
            <AddTenantDialog />
          </div>
        </div>
      )}
    </section>
  );
}
