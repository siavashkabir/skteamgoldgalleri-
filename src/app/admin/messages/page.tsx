import { requireTenantModule } from "@/lib/admin-context";
import { db } from "@/lib/db";

export default async function MessagesPage() {
  const { tenantId } = await requireTenantModule("ai");
  const result = await db.execute({
    sql: `WITH recent_conversations AS (
            SELECT id, tenant_id, title, customer_id, visitor_id, updated_at
            FROM ai_conversations
            WHERE tenant_id = ?
            ORDER BY updated_at DESC
            LIMIT 50
          )
          SELECT c.id, c.title, c.customer_id, c.visitor_id, c.updated_at,
                 p.full_name, p.mobile,
                 m.role, m.content, m.provider
          FROM recent_conversations c
          LEFT JOIN profiles p ON p.id = c.customer_id
          JOIN ai_messages m ON m.conversation_id = c.id
          ORDER BY c.updated_at DESC, m.created_at, m.rowid`,
    args: [tenantId],
  });
  const grouped = new Map<string, Conversation>();
  for (const row of result.rows) {
    const id = String(row.id);
    const item = grouped.get(id) ?? {
      id,
      title: row.title == null ? "" : String(row.title),
      name:
        row.full_name == null || !String(row.full_name)
          ? "مشتری مهمان"
          : String(row.full_name),
      mobile: row.mobile == null ? "" : String(row.mobile),
      updatedAt: String(row.updated_at),
      messages: [],
    };
    item.messages.push({
      role: String(row.role),
      content: String(row.content),
      provider: row.provider == null ? null : String(row.provider),
    });
    grouped.set(id, item);
  }
  const conversations = [...grouped.values()].slice(0, 50);

  return (
    <div>
      <h1 className="text-2xl font-semibold sm:text-3xl">گفت‌وگوهای مشتریان</h1>
      <p className="mt-2 text-sm text-[#969387]">
        تاریخچه دستیار فروشگاه؛ پیام‌ها به‌تفکیک مشتری و بازدیدکننده نمایش داده می‌شوند.
      </p>
      {!conversations.length ? (
        <p className="mt-7 rounded-2xl border border-white/[0.08] bg-[#171716] p-8 text-center text-sm text-[#969387]">
          هنوز گفت‌وگویی ثبت نشده است.
        </p>
      ) : (
        <div className="mt-7 space-y-4">
          {conversations.map((conversation) => (
            <details
              className="rounded-2xl border border-white/[0.08] bg-[#171716] p-5"
              key={conversation.id}
            >
              <summary className="cursor-pointer list-none">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{conversation.name}</p>
                    <p className="mt-1 line-clamp-1 text-xs text-[#969387]">
                      {conversation.title || conversation.id}
                    </p>
                  </div>
                  <p className="text-xs text-[#969387]" dir="ltr">
                    {conversation.updatedAt}
                    {conversation.mobile ? ` · ${conversation.mobile}` : ""}
                  </p>
                </div>
              </summary>
              <div className="mt-5 space-y-3 border-t border-white/[0.07] pt-5">
                {conversation.messages.map((message, index) => (
                  <div
                    className={`max-w-3xl rounded-xl px-4 py-3 text-sm leading-7 ${
                      message.role === "user"
                        ? "mr-auto bg-white/[0.05]"
                        : "ml-auto bg-[#d6ad56]/10"
                    }`}
                    key={`${conversation.id}-${index}`}
                  >
                    <p className="whitespace-pre-wrap">{message.content}</p>
                    {message.provider ? (
                      <p className="mt-2 text-[10px] text-white/35">
                        پاسخ از {message.provider}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

type Conversation = {
  id: string;
  title: string;
  name: string;
  mobile: string;
  updatedAt: string;
  messages: Array<{ role: string; content: string; provider: string | null }>;
};
