import { notFound } from "next/navigation";
import { getTenantAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import { deleteArticle, saveArticle } from "./actions";
import ArticleCoverPicker from "./article-cover-picker";
import AiGenerateButton from "../ai-generate-button";

export default async function ArticlesPage() {
  const context = await getTenantAdminContext();
  if (context.role !== "super_admin" && !context.enabledModules.includes("articles")) {
    notFound();
  }
  const result = await db.execute({
    sql: `SELECT id, title, slug, content, cover_image, is_published, updated_at
          FROM articles WHERE tenant_id = ? ORDER BY updated_at DESC`,
    args: [context.tenantId],
  });
  const galleryResult = await db.execute({
    sql: `SELECT image_url, images
          FROM products
          WHERE tenant_id = ? AND is_visible = 1`,
    args: [context.tenantId],
  });
  const gallery = Array.from(new Set(galleryResult.rows.flatMap((row) => {
    const urls: string[] = [];
    if (typeof row.image_url === "string" && row.image_url) urls.push(row.image_url);
    if (typeof row.images === "string") {
      try {
        const parsed = JSON.parse(row.images);
        if (Array.isArray(parsed)) {
          urls.push(...parsed.filter((url): url is string => typeof url === "string"));
        }
      } catch {}
    }
    return urls;
  })));
  return (
    <section>
      <h1 className="text-2xl font-semibold sm:text-3xl">مقالات و مطالب آموزشی</h1>
      <p className="mt-2 text-sm text-[#969387]">مدیریت بلاگ فروشگاه</p>
      <form action={saveArticle} className="mt-6 grid gap-3 rounded-2xl border border-white/[0.08] bg-[#171716] p-5 sm:grid-cols-2">
        <input name="title" required placeholder="عنوان مقاله" className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm" />
        <input name="slug" placeholder="نامک (اختیاری)" className="rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm" />
        <ArticleCoverPicker gallery={gallery} />
        <div className="sm:col-span-2">
          <textarea name="content" required rows={7} placeholder="متن مقاله" className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm" />
          {context.role === "super_admin" || context.enabledModules.includes("ai") ? (
            <AiGenerateButton
              instruction="یک مقاله فارسی قابل انتشار، با عنوان‌بندی Markdown و ساختار روشن برای فروشگاه بنویس. بدون ادعای نامطمئن."
              sourceNames={["title"]}
              targetName="content"
            />
          ) : null}
        </div>
        <label className="flex items-center gap-2 text-sm text-[#c5c1b6]">
          <input name="is_published" type="checkbox" value="1" /> منتشر شود
        </label>
        <button className="rounded-xl bg-[#d6ad56] px-5 py-3 text-sm font-semibold text-[#151514] sm:justify-self-end" type="submit">ذخیره مقاله</button>
      </form>
      <div className="mt-6 space-y-3">
        {result.rows.map((row) => (
          <article className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#171716] p-5" key={String(row.id)}>
            <div>
              <h2 className="font-semibold">{String(row.title)}</h2>
              <p className="mt-1 text-xs text-[#969387]">/{String(row.slug)} · {row.is_published ? "منتشرشده" : "پیش‌نویس"}</p>
            </div>
            <form action={deleteArticle}>
              <input name="id" type="hidden" value={String(row.id)} />
              <button className="rounded-lg border border-red-400/20 px-3 py-2 text-xs text-red-300" type="submit">حذف</button>
            </form>
          </article>
        ))}
      </div>
    </section>
  );
}
