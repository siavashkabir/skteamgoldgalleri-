"use server";

import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { getTenantAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";

function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

export async function saveReel(formData: FormData) {
  const context = await getTenantAdminContext();
  if (context.role !== "super_admin" && !context.enabledModules.includes("reels")) return;
  const title = text(formData, "title");
  const videoUrl = text(formData, "video_url");
  if (!title || !videoUrl) return;
  await db.execute({
    sql: `INSERT INTO reels (id, tenant_id, title, video_url, caption, is_published)
          VALUES (?, ?, ?, ?, ?, 1)
          ON CONFLICT(id) DO UPDATE SET title=excluded.title, video_url=excluded.video_url,
            caption=excluded.caption, updated_at=datetime('now')`,
    args: [randomUUID(), context.tenantId, title, videoUrl, text(formData, "caption")],
  });
  revalidatePath("/admin/reels");
  revalidatePath("/reels");
}

export async function deleteReel(formData: FormData) {
  const context = await getTenantAdminContext();
  if (context.role !== "super_admin" && !context.enabledModules.includes("reels")) return;
  const id = text(formData, "id");
  if (!id) return;
  await db.execute({
    sql: "DELETE FROM reels WHERE id = ? AND tenant_id = ?",
    args: [id, context.tenantId],
  });
  revalidatePath("/admin/reels");
}

export async function saveReelSettings(formData: FormData) {
  const context = await getTenantAdminContext();
  if (context.role !== "super_admin" && !context.enabledModules.includes("reels")) return;
  const on = (name: string) => (formData.get(name) ? 1 : 0);
  const number = (name: string, fallback: number) => {
    const value = Number(formData.get(name));
    return Number.isFinite(value) ? value : fallback;
  };
  const position = text(formData, "logo_position");
  await db.execute({
    sql: `INSERT INTO reel_settings (
            tenant_id, show_logo, logo_position, logo_size, logo_opacity,
            show_preroll, show_postroll, allow_download, max_duration,
            text_font, text_size, text_color, subtitle_font, subtitle_size,
            subtitle_color, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(tenant_id) DO UPDATE SET
            show_logo=excluded.show_logo, logo_position=excluded.logo_position,
            logo_size=excluded.logo_size, logo_opacity=excluded.logo_opacity,
            show_preroll=excluded.show_preroll, show_postroll=excluded.show_postroll,
            allow_download=excluded.allow_download, max_duration=excluded.max_duration,
            text_font=excluded.text_font, text_size=excluded.text_size,
            text_color=excluded.text_color, subtitle_font=excluded.subtitle_font,
            subtitle_size=excluded.subtitle_size, subtitle_color=excluded.subtitle_color,
            updated_at=datetime('now')`,
    args: [
      context.tenantId,
      on("show_logo"),
      ["top-left","top-right","bottom-left","bottom-right"].includes(position) ? position : "top-right",
      number("logo_size", 96),
      number("logo_opacity", 90),
      on("show_preroll"),
      on("show_postroll"),
      on("allow_download"),
      [30,60,180].includes(number("max_duration",60)) ? number("max_duration",60) : 60,
      text(formData,"text_font") || "Vazirmatn, Arial",
      number("text_size",42),
      text(formData,"text_color") || "#ffffff",
      text(formData,"subtitle_font") || "Vazirmatn, Arial",
      number("subtitle_size",34),
      text(formData,"subtitle_color") || "#ffffff",
    ],
  });
  revalidatePath("/admin/reels");
  revalidatePath("/admin/reels/settings");
  revalidatePath("/reels");
}
