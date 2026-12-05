"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { getSuperAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";

export type TenantArticleRow = {
  id: string;
  title: string;
  slug: string;
  isPublished: boolean;
  createdAt: string | null;
};

export type TenantReelRow = {
  id: string;
  title: string;
  videoUrl: string;
  caption: string;
  isPublished: boolean;
  createdAt: string | null;
};

function cleanText(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function cleanSlug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export async function listTenantArticles(tenantId: string): Promise<TenantArticleRow[]> {
  await getSuperAdminContext();
  try {
    const result = await db.execute({
      sql: `SELECT id, title, slug, is_published, created_at FROM articles
            WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 200`,
      args: [tenantId],
    });
    return result.rows.map((row) => ({
      id: String(row.id),
      title: String(row.title ?? ""),
      slug: String(row.slug ?? ""),
      isPublished: Number(row.is_published) === 1,
      createdAt: row.created_at == null ? null : String(row.created_at),
    }));
  } catch {
    return [];
  }
}

export async function saveTenantArticle(input: {
  tenantId: string;
  id?: string | null;
  title: unknown;
  content: unknown;
  coverImage?: unknown;
  isPublished?: unknown;
}): Promise<{ error?: string; articles?: TenantArticleRow[] }> {
  await getSuperAdminContext();
  const title = cleanText(input.title, 200);
  const content = cleanText(input.content, 60000);
  if (!title || !content) return { error: "عنوان و متن مقاله الزامی است." };

  const coverImage = cleanText(input.coverImage, 500);
  const isPublished = input.isPublished === false ? 0 : 1;
  const id = cleanText(input.id, 60) || randomUUID();
  let slug = cleanSlug(title) || `article-${id.slice(0, 8)}`;

  const duplicate = await db.execute({
    sql: "SELECT id FROM articles WHERE tenant_id = ? AND slug = ? AND id <> ? LIMIT 1",
    args: [input.tenantId, slug, id],
  });
  if (duplicate.rows[0]) slug = `${slug}-${id.slice(0, 4)}`;

  await db.execute({
    sql: `INSERT INTO articles (id, tenant_id, title, slug, content, cover_image, is_published, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(id) DO UPDATE SET title=excluded.title, slug=excluded.slug,
            content=excluded.content, cover_image=excluded.cover_image,
            is_published=excluded.is_published, updated_at=datetime('now')`,
    args: [id, input.tenantId, title, slug, content, coverImage || null, isPublished],
  });
  revalidatePath("/master-admin");
  return { articles: await listTenantArticles(input.tenantId) };
}

export async function deleteTenantArticle(
  tenantId: string,
  id: string,
): Promise<{ articles?: TenantArticleRow[]; error?: string }> {
  await getSuperAdminContext();
  const articleId = cleanText(id, 60);
  if (!articleId) return { error: "شناسه مقاله نامعتبر است." };
  await db.execute({
    sql: "DELETE FROM articles WHERE id = ? AND tenant_id = ?",
    args: [articleId, tenantId],
  });
  revalidatePath("/master-admin");
  return { articles: await listTenantArticles(tenantId) };
}

export async function listTenantReels(tenantId: string): Promise<TenantReelRow[]> {
  await getSuperAdminContext();
  try {
    const result = await db.execute({
      sql: `SELECT id, title, video_url, caption, is_published, created_at FROM reels
            WHERE tenant_id = ? ORDER BY created_at DESC LIMIT 200`,
      args: [tenantId],
    });
    return result.rows.map((row) => ({
      id: String(row.id),
      title: String(row.title ?? ""),
      videoUrl: String(row.video_url ?? ""),
      caption: String(row.caption ?? ""),
      isPublished: Number(row.is_published) === 1,
      createdAt: row.created_at == null ? null : String(row.created_at),
    }));
  } catch {
    return [];
  }
}

export async function saveTenantReel(input: {
  tenantId: string;
  id?: string | null;
  title: unknown;
  videoUrl: unknown;
  caption?: unknown;
  isPublished?: unknown;
}): Promise<{ error?: string; reels?: TenantReelRow[] }> {
  await getSuperAdminContext();
  const title = cleanText(input.title, 200);
  const videoUrl = cleanText(input.videoUrl, 600);
  if (!title || !videoUrl) return { error: "عنوان و لینک ویدیو الزامی است." };
  if (!/^https?:\/\//i.test(videoUrl)) return { error: "لینک ویدیو باید با http یا https شروع شود." };

  const id = cleanText(input.id, 60) || randomUUID();
  await db.execute({
    sql: `INSERT INTO reels (id, tenant_id, title, video_url, caption, is_published, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(id) DO UPDATE SET title=excluded.title, video_url=excluded.video_url,
            caption=excluded.caption, is_published=excluded.is_published,
            updated_at=datetime('now')`,
    args: [
      id,
      input.tenantId,
      title,
      videoUrl,
      cleanText(input.caption, 2000),
      input.isPublished === false ? 0 : 1,
    ],
  });
  revalidatePath("/master-admin");
  return { reels: await listTenantReels(input.tenantId) };
}

export async function deleteTenantReel(
  tenantId: string,
  id: string,
): Promise<{ reels?: TenantReelRow[]; error?: string }> {
  await getSuperAdminContext();
  const reelId = cleanText(id, 60);
  if (!reelId) return { error: "شناسه ریلز نامعتبر است." };
  await db.execute({
    sql: "DELETE FROM reels WHERE id = ? AND tenant_id = ?",
    args: [reelId, tenantId],
  });
  revalidatePath("/master-admin");
  return { reels: await listTenantReels(tenantId) };
}
