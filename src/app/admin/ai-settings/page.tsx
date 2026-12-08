import { redirect } from "next/navigation";
import { getTenantAdminContext } from "@/lib/admin-context";
import { listTenantProviders } from "@/lib/ai-gateway";
import ProviderSettings from "./provider-settings";

export const dynamic = "force-dynamic";

export default async function AiSettingsPage() {
  const context = await getTenantAdminContext();
  if (context.role === "super_admin") {
    redirect("/master-admin");
  }
  const providers = await listTenantProviders(context.tenantId);

  return (
    <section>
      <h1 className="text-2xl font-semibold sm:text-3xl">اتصال هوش مصنوعی فروشگاه</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[#969387]">
        کلید اختصاصی خودت را برای هر ارائه‌دهنده وارد کن؛ این کلید فقط برای
        فروشگاه «{context.tenantName}» استفاده می‌شود و با کلید سراسری پلتفرم
        قاطی نمی‌شود. کلیدها روی سرور رمزگذاری و ذخیره می‌شوند.
      </p>
      <ProviderSettings initialProviders={providers} />
      <div className="mt-6 rounded-2xl border border-white/[0.07] bg-[#171716] p-5 text-xs leading-6 text-[#8f8c81]">
        <p className="font-semibold text-[#c5c1b6]">چطور کار می‌کند؟</p>
        <ul className="mt-2 list-disc space-y-1 pr-5">
          <li>
            هر ارائه‌دهنده‌ای که فعال کنی و کلیدش را ذخیره کنی، به‌ترتیب «اولویت»
            (عدد کمتر = زودتر) برای پاسخ‌گویی امتحان می‌شود.
          </li>
          <li>
            اگر همهٔ کلیدهای اختصاصی خطا بدهند، سامانه از کلید سراسری پلتفرم
            استفاده می‌کند تا سایت بدون پاسخ نماند.
          </li>
          <li>
            نشانی باید سازگار با OpenAI باشد و به <span dir="ltr">/chat/completions</span>{" "}
            ختم شود؛ برای سرویس سفارشی، آدرس پایه (مثل{" "}
            <span dir="ltr">https://api.openai.com/v1</span>) را وارد کن.
          </li>
          <li>
            آزمون اتصال فقط یک درخواست کوتاه می‌فرستد و کلید را ذخیره نمی‌کند.
          </li>
        </ul>
      </div>
    </section>
  );
}
