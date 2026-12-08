"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getTenantAdminContext } from "@/lib/admin-context";
import { readEncryptedPlatformValue } from "@/lib/ai-gateway";
import { db } from "@/lib/db";
import {
  normalizeInstagramUsername,
  readInstagramProfilePage,
  type InstagramProfileSnapshot,
} from "@/lib/instagram";

const INSTAGRAM_READER_TOKEN_KEY = "instagram_reader_token";

export type InstagramReadResult =
  | ({ ok: true } & InstagramProfileSnapshot)
  | { ok: false; error: string };

export async function readInstagramPage(input: {
  address: string;
}): Promise<InstagramReadResult> {
  const context = await getTenantAdminContext();
  if (context.role !== "super_admin" && !context.enabledModules.includes("ai")) {
    return { ok: false, error: "هوش مصنوعی برای این فروشگاه فعال نیست." };
  }
  const username = normalizeInstagramUsername(String(input.address ?? ""));
  if (!username) {
    return {
      ok: false,
      error: "آدرس پیج معتبر نیست. شناسه یا لینک کامل پیج اینستاگرام را بنویس.",
    };
  }
  try {
    const apifyToken = await readEncryptedPlatformValue(
      INSTAGRAM_READER_TOKEN_KEY,
    ).catch(() => null);
    return {
      ok: true,
      ...(await readInstagramProfilePage(username, { apifyToken })),
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "خواندن پیج اینستاگرام ناموفق بود.",
    };
  }
}

function slugify(value: string): string {
  const normalized = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized || randomUUID();
}

export async function saveInstagramArticle(input: {
  title: string;
  content: string;
}): Promise<{ ok: boolean; message: string }> {
  const context = await getTenantAdminContext();
  if (
    context.role !== "super_admin" &&
    !context.enabledModules.includes("articles")
  ) {
    return { ok: false, message: "بخش مقالات برای این فروشگاه فعال نیست." };
  }
  const tenantId = context.tenantId;
  const title = String(input.title ?? "").trim().slice(0, 200);
  const content = String(input.content ?? "").trim();
  if (!title || !content) {
    return { ok: false, message: "عنوان و متن مقاله لازم است." };
  }
  if (content.length > 60_000) {
    return { ok: false, message: "متن مقاله بیش از حد طولانی است." };
  }
  await db.execute({
    sql: `INSERT INTO articles (id, tenant_id, title, slug, content, cover_image, is_published, updated_at)
          VALUES (?, ?, ?, ?, ?, NULL, 0, datetime('now'))`,
    args: [randomUUID(), tenantId, title, slugify(title), content],
  });
  revalidatePath("/admin/articles");
  return { ok: true, message: "مقاله به‌صورت پیش‌نویس ذخیره شد." };
}
