"use server";

import { revalidatePath } from "next/cache";
import { getTenantAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import { randomUUID } from "node:crypto";

function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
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

export async function saveArticle(formData: FormData) {
  const context = await getTenantAdminContext();
  if (context.role !== "super_admin" && !context.enabledModules.includes("articles")) {
    return;
  }
  const id = text(formData, "id") || randomUUID();
  const title = text(formData, "title");
  const content = text(formData, "content");
  const coverImage = text(formData, "cover_image");
  const slug = slugify(text(formData, "slug") || title);
  const isPublished = formData.get("is_published") ? 1 : 0;
  if (!title) return;

  await db.execute({
    sql: `INSERT INTO articles (id, tenant_id, title, slug, content, cover_image, is_published, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(id) DO UPDATE SET title=excluded.title, slug=excluded.slug,
            content=excluded.content, cover_image=excluded.cover_image,
            is_published=excluded.is_published, updated_at=datetime('now')`,
    args: [id, context.tenantId, title, slug, content, coverImage || null, isPublished],
  });
  revalidatePath("/admin/articles");
}

export async function deleteArticle(formData: FormData) {
  const context = await getTenantAdminContext();
  if (context.role !== "super_admin" && !context.enabledModules.includes("articles")) return;
  const id = text(formData, "id");
  if (!id) return;
  await db.execute({
    sql: "DELETE FROM articles WHERE id = ? AND tenant_id = ?",
    args: [id, context.tenantId],
  });
  revalidatePath("/admin/articles");
}
