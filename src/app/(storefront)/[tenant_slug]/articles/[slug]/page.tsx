import Image from "next/image";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getStoreBySlug } from "@/lib/storefront-data";

export default async function ArticlePage(props: PageProps<"/[tenant_slug]/articles/[slug]">) {
  const { tenant_slug: slug, slug: articleSlug } = await props.params;
  const store = await getStoreBySlug(slug);
  if (!store || !store.enabledModules.includes("articles")) notFound();
  const result = await db.execute({
    sql: `SELECT title, content, cover_image, created_at
          FROM articles WHERE tenant_id = ? AND slug = ? AND is_published = 1 LIMIT 1`,
    args: [store.id, articleSlug],
  });
  const article = result.rows[0];
  if (!article) notFound();
  return (
    <article className="mx-auto max-w-3xl px-5 py-14 sm:px-8">
      {article.cover_image ? (
        <Image alt="" className="mb-8 h-72 w-full rounded-3xl object-cover" height={576} src={String(article.cover_image)} unoptimized width={1152} />
      ) : null}
      <h1 className="text-3xl font-semibold leading-relaxed sm:text-4xl">{String(article.title)}</h1>
      <div className="mt-8 whitespace-pre-wrap text-base leading-9 text-[var(--color-text)]/75">{String(article.content)}</div>
    </article>
  );
}
