import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getStoreBySlug } from "@/lib/storefront-data";
import { tenantHref } from "@/lib/tenant-href";

export default async function ArticlesPage(props: PageProps<"/[tenant_slug]/articles">) {
  const { tenant_slug: slug } = await props.params;
  const store = await getStoreBySlug(slug);
  if (!store || !store.enabledModules.includes("articles")) notFound();
  const result = await db.execute({
    sql: `SELECT id, title, slug, content, cover_image, created_at
          FROM articles WHERE tenant_id = ? AND is_published = 1
          ORDER BY created_at DESC`,
    args: [store.id],
  });
  return (
    <section className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
      <p className="text-xs font-medium text-[var(--color-primary)]">دانش و تجربه</p>
      <h1 className="mt-2 text-3xl font-semibold">مقالات و مطالب آموزشی</h1>
      {result.rows.length ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {result.rows.map((row) => (
            <Link className="glass-card overflow-hidden rounded-3xl border border-[var(--color-border)]/[0.08] bg-[var(--color-card)]" href={tenantHref(store, `/articles/${String(row.slug)}`)} key={String(row.id)}>
              {row.cover_image ? (
                <Image alt="" className="h-52 w-full object-cover" height={416} src={String(row.cover_image)} unoptimized width={624} />
              ) : (
                <div className="h-52 bg-[linear-gradient(135deg,color-mix(in_srgb,var(--color-primary)_18%,transparent),transparent)]" />
              )}
              <div className="p-5">
                <h2 className="text-lg font-semibold">{String(row.title)}</h2>
                <p className="mt-3 line-clamp-3 text-sm leading-7 text-[var(--color-muted)]">{String(row.content).replace(/<[^>]*>/g, "").slice(0, 180)}</p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <p className="mt-8 rounded-3xl border border-[var(--color-border)]/[0.08] p-8 text-sm text-[var(--color-muted)]">هنوز مقاله‌ای منتشر نشده است.</p>
      )}
    </section>
  );
}
