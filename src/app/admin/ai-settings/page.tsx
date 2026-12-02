import { requireTenantModule } from "@/lib/admin-context";
import { listTenantProviders } from "@/lib/ai-gateway";
import ProviderSettings from "./provider-settings";
import PersonaSettings from "./persona-settings";

export default async function AiSettingsPage() {
  const { tenantId } = await requireTenantModule("ai");
  const providers = await listTenantProviders(tenantId);
  return (
    <div>
      <h1 className="text-2xl font-semibold sm:text-3xl">تنظیمات هوش مصنوعی</h1>
      <p className="mt-2 max-w-3xl text-sm leading-7 text-[#969387]">
        ارائه‌دهندگان فعال به‌ترتیب اولویت استفاده می‌شوند. در صورت خطا، درخواست
        به ارائه‌دهنده بعدی منتقل می‌شود. کلیدها فقط به‌صورت رمزنگاری‌شده ذخیره می‌شوند.
      </p>
      <PersonaSettings />
      <ProviderSettings initialProviders={providers} />
    </div>
  );
}
