import { requireTenantModule } from "@/lib/admin-context";
import { db } from "@/lib/db";
import { parseTenantAiConfig } from "@/lib/tenant-ai";
import AiStudioClient from "./studio-client";

export const dynamic = "force-dynamic";

export default async function AiStudioPage() {
  const { tenantId } = await requireTenantModule("ai");
  let config = parseTenantAiConfig({});
  try {
    const result = await db.execute({
      sql: `SELECT ai_config, ai_persona_mode, ai_allowed_topics, ai_custom_prompt
            FROM tenants WHERE id = ? LIMIT 1`,
      args: [tenantId],
    });
    const row = result.rows[0];
    config = parseTenantAiConfig(row?.ai_config, {
      mode: row?.ai_persona_mode,
      allowedTopics: row?.ai_allowed_topics,
      customPrompt: row?.ai_custom_prompt,
    });
  } catch (error) {
    console.warn("AI studio settings could not be loaded", error);
  }

  return (
    <section>
      <h1 className="text-2xl font-semibold sm:text-3xl">استودیو هوش مصنوعی</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-[#969387]">
        متن محصول و مقاله، کپشن و سناریوی ریلز، و ویرایش سبک تصویر و ویدیو را
        همین‌جا بدون برنامهٔ دیگری انجام بده. تصاویر پیش از ارسال به مدل فشرده
        می‌شوند تا پاسخ سریع‌تر و هزینه کمتر باشد.
      </p>
      <AiStudioClient
        assistantName={config.assistantName}
        capabilities={config.capabilities}
      />
    </section>
  );
}
