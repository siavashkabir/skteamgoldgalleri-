import { notFound } from "next/navigation";
import Link from "next/link";
import { getTenantAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import ReelsEditor from "./reels-editor";
import { deleteReel, saveReel } from "./actions";
import AiGenerateButton from "../ai-generate-button";

export default async function ReelsPage() {
  const context = await getTenantAdminContext();
  if (!context.enabledModules.includes("reels")) notFound();
  const [reels, tenant, reelSettingsResult] = await Promise.all([
    db.execute({
      sql: `SELECT id, title, video_url, caption, created_at
            FROM reels WHERE tenant_id = ? AND is_published = 1
            ORDER BY sort_order DESC, created_at DESC`,
      args: [context.tenantId],
    }),
    db.execute({
      sql: "SELECT name, logo_url FROM tenants WHERE id = ?",
      args: [context.tenantId],
    }),
    db.execute({
      sql: "SELECT * FROM reel_settings WHERE tenant_id = ?",
      args: [context.tenantId],
    }),
  ]);
  const tenantRow = tenant.rows[0];
  const reelSettings = reelSettingsResult.rows[0];
  const reelSettingsProps = {
    showLogo: reelSettings ? Number(reelSettings.show_logo) === 1 : true,
    logoPosition: ["top-left","top-right","bottom-left","bottom-right"].includes(String(reelSettings?.logo_position))
      ? String(reelSettings?.logo_position) as "top-left"|"top-right"|"bottom-left"|"bottom-right"
      : "top-right" as const,
    logoSize: reelSettings ? Number(reelSettings.logo_size) : 96,
    logoOpacity: reelSettings ? Number(reelSettings.logo_opacity) : 90,
    maxDuration: reelSettings ? Number(reelSettings.max_duration) : 60,
    textFont: reelSettings ? String(reelSettings.text_font) : "Vazirmatn, Arial",
    textSize: reelSettings ? Number(reelSettings.text_size) : 42,
    textColor: reelSettings ? String(reelSettings.text_color) : "#ffffff",
    subtitleFont: reelSettings ? String(reelSettings.subtitle_font) : "Vazirmatn, Arial",
    subtitleSize: reelSettings ? Number(reelSettings.subtitle_size) : 34,
    subtitleColor: reelSettings ? String(reelSettings.subtitle_color) : "#ffffff",
    showPreroll: reelSettings ? Number(reelSettings.show_preroll) === 1 : true,
    showPostroll: reelSettings ? Number(reelSettings.show_postroll) === 1 : true,
    allowDownload: reelSettings ? Number(reelSettings.allow_download) === 1 : true,
  };
  return (
    <section>
      <h1 className="text-2xl font-semibold sm:text-3xl">مدیریت ریلز</h1>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#969387]">پردازش و فشرده‌سازی ویدیوها کاملاً در مرورگر انجام می‌شود.</p>
        <Link className="rounded-xl border border-[#d6ad56]/30 px-4 py-2 text-xs text-[#e2c16d]" href="/admin/reels/settings">تنظیمات ریلز</Link>
      </div>
      <div className="mt-6 rounded-2xl border border-white/[0.08] bg-[#171716] p-5">
        <ReelsEditor
          settings={reelSettingsProps}
          tenantLogo={tenantRow?.logo_url == null ? null : String(tenantRow.logo_url)}
          tenantName={String(tenantRow?.name ?? context.tenantName)}
        />
      </div>
      <form action={saveReel} className="mt-5 grid gap-3 rounded-2xl border border-white/[0.08] bg-[#171716] p-5 sm:grid-cols-2">
        <input name="video_url" required readOnly placeholder="آدرس ویدیو پس از آپلود نهایی" className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm sm:col-span-2" />
        <label className="text-xs text-[#aaa79b]">
          عنوان ریلز
          <input name="title" required placeholder="عنوان جذاب و کوتاه" className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm" />
          <AiGenerateButton
            instruction="یک عنوان کوتاه و جذاب برای ریلز بنویس؛ فقط یک عنوان بدون توضیح اضافی."
            kind="reel"
            sourceNames={["caption"]}
            targetName="title"
          />
        </label>
        <label className="text-xs text-[#aaa79b]">
          کپشن ریلز
          <input name="caption" placeholder="کپشن کوتاه همراه هشتگ" className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm" />
          <AiGenerateButton
            instruction="کپشن کوتاه، سناریوی متن روی ویدیو و هشتگ‌های مرتبط برای این ریلز بنویس."
            kind="reel"
            sourceNames={["title"]}
            targetName="caption"
          />
        </label>
        <button className="rounded-xl bg-[#d6ad56] px-5 py-3 text-sm font-semibold text-[#151514] sm:col-span-2 sm:justify-self-end" type="submit">
          انتشار ریلز
        </button>
      </form>
      <div className="mt-6 space-y-3">
        {reels.rows.map((row) => (
          <article className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#171716] p-5" key={String(row.id)}>
            <div>
              <h2 className="font-semibold">{String(row.title)}</h2>
              <p className="mt-1 max-w-xl truncate text-xs text-[#969387]">{String(row.caption)}</p>
            </div>
            <form action={deleteReel}>
              <input name="id" type="hidden" value={String(row.id)} />
              <button className="rounded-lg border border-red-400/20 px-3 py-2 text-xs text-red-300" type="submit">حذف</button>
            </form>
          </article>
        ))}
      </div>
    </section>
  );
}
