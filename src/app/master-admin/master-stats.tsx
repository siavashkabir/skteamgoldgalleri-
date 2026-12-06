import { StoreIcon } from "./master-icons";

type Props = {
  tenantCount: number;
};

export function MasterStats({ tenantCount }: Props) {
  return (
<section
              aria-label="آمار کلی"
              className="mb-8 grid gap-4 sm:grid-cols-2"
            >
              <article className="rounded-2xl border border-white/[0.07] bg-[#171716] p-5 sm:p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-[#99978c]">
                      فروشگاه‌های ثبت‌شده
                    </p>
                    <p className="mt-4 text-3xl font-semibold tabular-nums">
                      {tenantCount.toLocaleString("fa-IR")}
                    </p>
                  </div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#d6ad56]/[0.10] text-[#d6ad56]">
                    <StoreIcon />
                  </span>
                </div>
                <p className="mt-4 text-xs text-[#77766e]">
                  تعداد کل فروشگاه‌های ثبت‌شده در سامانه
                </p>
              </article>
              <article className="rounded-2xl border border-white/[0.07] bg-[#171716] p-5 sm:p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-[#99978c]">پایگاه داده</p>
                    <p className="mt-4 text-2xl font-semibold">Turso</p>
                  </div>
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-400/[0.08] text-emerald-300">
                    <DatabaseIcon />
                  </span>
                </div>
                <p className="mt-4 text-xs text-[#77766e]">
                  اطلاعات فروشگاه‌ها از پایگاه داده خوانده می‌شود
                </p>
              </article>
            </section>
  );
}

function DatabaseIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      fill="none"
      className="h-5 w-5"
    >
      <ellipse cx="10" cy="4" rx="6.5" ry="2.5" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M3.5 4v6c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5V4m-13 6v6c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5v-6"
        stroke="currentColor"
        strokeWidth="1.4"
      />
    </svg>
  );
}
