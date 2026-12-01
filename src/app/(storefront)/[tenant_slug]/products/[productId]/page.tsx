import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getOptionalAuthenticatedProfile } from "@/lib/admin-context";
import { getStoreBySlug, getVisibleProduct } from "@/lib/storefront-data";
import { storefrontMetadata } from "@/lib/storefront-seo";
import AddToCartButton from "../../../product-actions";
import ProductDescription from "../../../product-description";
import ProductReviews, { type ProductReview } from "../../../product-reviews";

export async function generateMetadata({
  params,
  pathPrefix,
}: {
  params: Promise<{ tenant_slug: string; productId: string }>;
  pathPrefix?: string;
}): Promise<Metadata> {
  const { tenant_slug: slug, productId } = await params;
  const store = await getStoreBySlug(slug);
  if (!store) {
    return {};
  }
  const product = await getVisibleProduct(store.id, productId);
  return storefrontMetadata(store, {
    title: product?.name,
    description: product?.description,
    image: product?.imageUrl,
    path: `${pathPrefix ?? `/${slug}`}/products/${encodeURIComponent(productId)}`,
  });
}

export default function ProductDetailsPage(
  props: PageProps<"/[tenant_slug]/products/[productId]">,
) {
  return (
    <Suspense
      fallback={
        <main className="min-h-[65vh] bg-[var(--color-bg)]" aria-busy="true" />
      }
    >
      <ProductDetailsContent params={props.params} />
    </Suspense>
  );
}

async function ProductDetailsContent({
  params,
}: {
  params: Promise<{ tenant_slug: string; productId: string }>;
}) {
  const { tenant_slug: slug, productId } = await params;
  const store = await getStoreBySlug(slug);
  if (!store) {
    notFound();
  }
  if (
    !store.enabledModules.includes("ecommerce") ||
    store.enabledModules.includes("corporate") ||
    store.templateId === "corporate"
  ) {
    notFound();
  }
  const product = await getVisibleProduct(store.id, productId);
  if (!product) {
    notFound();
  }
  const [reviewResult, profile] = await Promise.all([
    db.execute({
      sql: `SELECT r.id, r.rating, r.comment, r.created_at
            FROM reviews r
            WHERE r.tenant_id = ? AND r.product_id = ?
            ORDER BY r.created_at DESC
            LIMIT 30`,
      args: [store.id, product.id],
    }),
    getOptionalAuthenticatedProfile(),
  ]);
  const reviews: ProductReview[] = reviewResult.rows.map((row) => ({
    id: String(row.id),
    name: "خریدار",
    rating: Number(row.rating),
    comment: String(row.comment),
    createdAt: String(row.created_at),
  }));
  const customerId =
    profile?.role === "customer" && profile.tenantId === store.id
      ? profile.userId
      : null;
  const purchase = customerId
    ? await db.execute({
        sql: `SELECT 1 FROM orders o
              JOIN order_items oi ON oi.order_id = o.id
              WHERE o.tenant_id = ? AND o.customer_id = ?
                AND oi.tenant_id = ? AND oi.product_id = ?
              LIMIT 1`,
        args: [store.id, customerId, store.id, product.id],
      })
    : null;
  const loginPath = customerId
    ? ""
    : `/login?next=${encodeURIComponent(`/${store.slug}/products/${product.id}`)}`;

  return (
    <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
      <nav className="mb-7 flex items-center gap-2 text-xs text-[#858378]">
        <Link className="transition hover:text-[var(--color-primary)]" href={`/${store.slug}`}>
          فروشگاه
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate text-[#c5c1b6]">{product.name}</span>
      </nav>

      <article className="grid overflow-hidden rounded-[1.75rem] border border-white/[0.07] bg-[var(--color-surface)] md:grid-cols-2">
        <div className="relative min-h-[320px] bg-[radial-gradient(ellipse_at_50%_45%,color-mix(in_srgb,var(--color-primary)_14%,transparent),color-mix(in_srgb,var(--color-text)_1%,transparent)_65%)] sm:min-h-[460px]">
          {product.imageUrl ? (
            <Image
              alt={product.name}
              className="object-cover"
              fill
              priority
              sizes="(max-width: 768px) 100vw, 50vw"
              src={product.imageUrl}
              unoptimized
            />
          ) : (
            <div className="flex min-h-[320px] h-full items-center justify-center sm:min-h-[460px]">
              <span className="text-8xl font-extralight text-[var(--color-primary)]/60">
                ◈
              </span>
            </div>
          )}
          {product.images.length > 1 ? (
            <div className="absolute inset-x-0 bottom-0 flex gap-2 overflow-x-auto p-4">
              {product.images.map((image, index) => (
                <Image
                  alt={`${product.name} - تصویر ${index + 1}`}
                  className="h-20 w-20 shrink-0 rounded-lg object-cover"
                  height={80}
                  key={image}
                  src={image}
                  unoptimized
                  width={80}
                />
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex flex-col p-6 sm:p-9 lg:p-12">
          <p className="text-xs font-medium text-[var(--color-primary)]">
            {product.categoryName || "کالکشن گالری"}
          </p>
          <h1 className="mt-3 text-2xl font-semibold leading-relaxed sm:text-3xl">
            {product.name}
          </h1>
          <div className="mt-5 flex flex-wrap gap-3">
            <span className="rounded-full border border-white/[0.08] px-3.5 py-2 text-xs text-[#c5c1b6]">
              وزن:{" "}
              {product.weight === null
                ? "ثبت نشده"
                : `${product.weight.toLocaleString("fa-IR")} گرم`}
            </span>
            <span className="rounded-full border border-white/[0.08] px-3.5 py-2 text-xs text-[#c5c1b6]">
              طلای منتخب
            </span>
          </div>
          <p className="mt-7 text-2xl font-semibold text-[var(--color-primary)]">
            {product.price !== null &&
            Number.isFinite(product.price) &&
            product.price > 0
              ? formatPrice(product.price)
              : "قیمت استعلام شود"}
          </p>

          <div className="mt-8 border-t border-white/[0.07] pt-6">
            <h2 className="mb-4 text-sm font-semibold text-[var(--color-text)]">
              توضیحات محصول
            </h2>
            {product.description ? (
              <ProductDescription description={product.description} />
            ) : (
              <p className="text-sm leading-7 text-[#858378]">
                توضیحات بیشتری برای این محصول ثبت نشده است.
              </p>
            )}
          </div>

          {Object.entries(product.specifications).length ? (
            <section className="mt-6 border-t border-white/[0.07] pt-6">
              <h2 className="mb-3 text-sm font-semibold text-[var(--color-text)]">
                مشخصات
              </h2>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                {Object.entries(product.specifications).map(([key, value]) => (
                  <div className="rounded-lg bg-white/[0.03] px-3 py-2" key={key}>
                    <dt className="text-xs text-[#858378]">{key}</dt>
                    <dd className="mt-1 text-[var(--color-text)]">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
          {Object.entries(product.customFields).length ? (
            <dl className="mt-5 grid gap-2 sm:grid-cols-2">
              {Object.entries(product.customFields).map(([key, value]) => (
                <div className="rounded-lg bg-[var(--color-bg)]/50 p-3 text-sm" key={key}>
                  <dt className="text-xs text-[#858378]">{key}</dt>
                  <dd className="mt-1">{value}</dd>
                </div>
              ))}
            </dl>
          ) : null}

          <div className="mt-auto pt-8">
            <AddToCartButton product={product} store={store} />
            <p className="mt-3 text-center text-[11px] leading-5 text-[#77766e]">
              ثبت سفارش به معنی پرداخت آنلاین نیست؛ هماهنگی نهایی پس از ثبت
              سفارش انجام می‌شود.
            </p>
          </div>
        </div>
      </article>
      <ProductReviews
        average={product.ratingAverage}
        canReview={Boolean(purchase?.rows.length)}
        count={product.ratingCount}
        loginPath={loginPath}
        productId={product.id}
        reviews={reviews}
      />
    </div>
  );
}

function formatPrice(value: number): string {
  return `${value.toLocaleString("fa-IR")} تومان`;
}
