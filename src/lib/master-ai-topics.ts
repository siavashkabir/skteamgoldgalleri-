import "server-only";

import { db } from "@/lib/db";

/**
 * حافظهٔ گفتگوی دستیار مستر ادمین.
 * پیش از این، موضوع‌ها فقط در localStorage مرورگر مدیر ذخیره می‌شد و با تغییر
 * مرورگر، دستگاه یا حالت ناشناس از بین می‌رفت. این ماژول همان ساختار را روی
 * platform_settings نگه می‌دارد تا گفتگو پس از خروج از صفحه هم باقی بماند.
 */
const TOPICS_KEY_PREFIX = "master_ai_topics_";
const MAX_TOPICS = 30;
const MAX_MESSAGES_PER_TOPIC = 160;
const MAX_MESSAGE_CHARS = 8000;
const MAX_TOPICS_JSON = 900_000;

export type StoredTopicMessage = { role: "user" | "assistant"; content: string };

export type StoredTopic = {
  id: string;
  title: string;
  tenantId: string;
  generalChat: boolean;
  messages: StoredTopicMessage[];
  /** پیش‌نویس اعمال‌نشدهٔ دستیار (مثل مقاله) تا پس از بازخوانی صفحه از دست نرود. */
  proposal?: Record<string, unknown> | null;
  updatedAt: number;
};

// متن کامل مقاله در پیش‌نویس ذخیره می‌شود؛ سقف باید به همان اندازه اجازه بدهد.
const MAX_PROPOSAL_CHARS = 60000;

function cleanProposal(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  try {
    if (JSON.stringify(value).length > MAX_PROPOSAL_CHARS) return null;
  } catch {
    return null;
  }
  return value as Record<string, unknown>;
}

export function normalizeTopicScope(value: unknown): string {
  if (typeof value !== "string") return "main";
  if (value === "main") return "main";
  if (/^locked:[A-Za-z0-9_-]{1,60}$/.test(value)) return value;
  return "main";
}

function storageKey(userId: string, scope: string) {
  return `${TOPICS_KEY_PREFIX}${scope}_${userId}`;
}

function cleanMessage(value: unknown): StoredTopicMessage | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (record.role !== "user" && record.role !== "assistant") return null;
  if (typeof record.content !== "string") return null;
  const content = record.content.slice(0, MAX_MESSAGE_CHARS);
  if (!content.trim()) return null;
  return { role: record.role, content };
}

export function parseStoredTopics(value: unknown): StoredTopic[] {
  let parsed: unknown = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  const topics: StoredTopic[] = [];
  for (const raw of parsed.slice(0, MAX_TOPICS)) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const record = raw as Record<string, unknown>;
    if (typeof record.id !== "string" || !record.id.trim()) continue;
    const messages: StoredTopicMessage[] = [];
    if (Array.isArray(record.messages)) {
      for (const message of record.messages.slice(-MAX_MESSAGES_PER_TOPIC)) {
        const clean = cleanMessage(message);
        if (clean) messages.push(clean);
      }
    }
    const updatedAt = Number(record.updatedAt);
    const proposal = cleanProposal(record.proposal);
    topics.push({
      id: record.id.slice(0, 80),
      title:
        typeof record.title === "string" && record.title.trim()
          ? record.title.trim().slice(0, 120)
          : "موضوع جدید",
      tenantId: typeof record.tenantId === "string" ? record.tenantId.slice(0, 100) : "",
      generalChat: record.generalChat === true,
      messages,
      proposal,
      updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : Date.now(),
    });
  }
  return topics;
}

export async function loadMasterAiTopics(
  userId: string,
  scope: string,
): Promise<StoredTopic[]> {
  const result = await db.execute({
    sql: "SELECT value FROM platform_settings WHERE key = ? LIMIT 1",
    args: [storageKey(userId, scope)],
  });
  return parseStoredTopics(result.rows[0]?.value);
}

export async function saveMasterAiTopics(
  userId: string,
  scope: string,
  topics: StoredTopic[],
) {
  const serialized = JSON.stringify(topics.slice(0, MAX_TOPICS));
  if (serialized.length > MAX_TOPICS_JSON) {
    throw new Error("تاریخچهٔ گفتگو بیش از حد بزرگ شده است؛ چند موضوع قدیمی را حذف کن.");
  }
  await db.execute({
    sql: `INSERT INTO platform_settings (key, value) VALUES (?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    args: [storageKey(userId, scope), serialized],
  });
}

/**
 * پیام‌های یک گفتگو را سمت سرور ثبت می‌کند تا حتی اگر مدیر پیش از رسیدن پاسخ
 * صفحه را ببندد، پاسخ در تاریخچه باقی بماند. اگر همان پیام‌ها قبلاً ذخیره شده
 * باشند (وقتی رابط هم تاریخچه را می‌فرستد) دوباره اضافه نمی‌شوند.
 */
export async function appendMasterAiMessages(
  userId: string,
  scope: string,
  topicId: string,
  additions: StoredTopicMessage[],
) {
  const clean: StoredTopicMessage[] = [];
  for (const item of additions) {
    const parsed = cleanMessage(item);
    if (parsed) clean.push(parsed);
  }
  if (!clean.length) return;
  const topics = await loadMasterAiTopics(userId, scope);
  const topic = topics.find((item) => item.id === topicId);
  if (!topic) return;
  const tail = topic.messages.slice(-clean.length);
  const alreadyStored =
    tail.length === clean.length &&
    tail.every((item, index) => item.role === clean[index].role && item.content === clean[index].content);
  if (!alreadyStored) {
    topic.messages = [...topic.messages, ...clean].slice(-MAX_MESSAGES_PER_TOPIC);
    topic.updatedAt = Date.now();
    await saveMasterAiTopics(userId, scope, topics);
  }
}
