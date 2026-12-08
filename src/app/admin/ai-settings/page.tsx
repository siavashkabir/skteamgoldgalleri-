import { getTenantAdminContext } from "@/lib/admin-context";

export const dynamic = "force-dynamic";

export default async function AiSettingsPage() {
  const context = await getTenantAdminContext();

  return (
    <section>
      <h1 className="text-2xl font-semibold sm:text-3xl">هوش مصنوعی فروشگاه</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[#969387]">
        هوش مصنوعی این فروشگاه از سوی SK Team مدیریت می‌شود. کلید و مدل روی
        سرور پلتفرم تنظیم شده است و شما نیازی به وارد کردن کلید ندارید.
      </p>
      <div className="mt-6 rounded-2xl border border-white/[0.07] bg-[#171716] p-5 text-sm leading-7 text-[#bdb9ad]">
        <p className="font-semibold text-[#c5c1b6]">
          فروشگاه «{context.tenantName}»
        </p>
        <ul className="mt-3 list-disc space-y-2 pr-5 text-xs leading-6 text-[#8f8c81]">
          <li>
            چت هوش مصنوعی سایت، پاسخ به مشتری، تولید توضیح محصول، مقاله و محتوای
            ریلز از همین سرویس استفاده می‌کنند.
          </li>
          <li>
            اگر پاسخ‌ها به دانش فروشگاه شما نیاز دارد، از مدیر پلتفرم بخواهید
            شخصیت و محدوده پاسخ فروشگاه را تنظیم کند.
          </li>
          <li>
            استودیو هوش مصنوعی برای ساخت محتوا در منوی پنل شما فعال است.
          </li>
        </ul>
      </div>
    </section>
  );
}
