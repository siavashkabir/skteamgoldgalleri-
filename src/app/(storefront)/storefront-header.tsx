"use client";

import Link from "next/link";
import Image from "next/image";
import { useCart } from "./storefront-provider";
import LivePriceWidget from "./live-price-widget";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { StorefrontCategory, StorefrontStore } from "@/lib/storefront-types";
import { categoryFilterValue } from "@/lib/category-filters";
import { tenantHref } from "@/lib/tenant-href";

export default function StorefrontHeader({
  store,
  categories,
}: {
  store: StorefrontStore;
  categories: StorefrontCategory[];
}) {
  const { itemCount } = useCart();
  const [search, setSearch] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const router = useRouter();
  const isCorporate =
    store.templateId === "corporate" ||
    store.enabledModules.includes("corporate");
  const hasEcommerce =
    store.enabledModules.includes("ecommerce") && !isCorporate;
  const layout = store.themeSettings.layout;
  const compactHeader = layout.headerDensity === "compact";
  const headerJustify =
    layout.menuAlign === "start"
      ? "justify-start gap-6"
      : layout.menuAlign === "center"
        ? "justify-center gap-6"
        : "justify-between";
  const mobileMenuClassName =
    layout.mobileMenuStyle === "list"
      ? "flex flex-col"
      : layout.mobileMenuColumns === 1
        ? "grid grid-cols-1"
        : "grid grid-cols-2";
  const mobileCategoriesSpan =
    layout.mobileMenuStyle === "grid" && layout.mobileMenuColumns === 2
      ? "col-span-2"
      : "";

  return (
    <header
      className={`${layout.headerSticky ? "sticky top-0" : "relative"} z-30 border-b border-[var(--color-border)] bg-[var(--color-bg)]/95 backdrop-blur-xl`}
    >
      <div className={`mx-auto flex ${compactHeader ? "h-16" : "h-[76px]"} max-w-7xl items-center ${headerJustify} gap-4 px-5 sm:px-8`}>
        <Link
          className="flex min-w-0 items-center gap-3"
          href={tenantHref(store, "/")}
        >
          {store.logoUrl ? (
            <Image
              alt=""
              className={`${compactHeader ? "h-9 w-9" : "h-11 w-11"} rounded-xl object-cover`}
              height={compactHeader ? 36 : 44}
              src={store.logoUrl}
              unoptimized
              width={compactHeader ? 36 : 44}
            />
          ) : (
            <span
              className={`flex ${compactHeader ? "h-9 w-9 text-lg" : "h-11 w-11 text-xl"} shrink-0 items-center justify-center rounded-2xl border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/[0.09] font-semibold text-[var(--color-primary)]`}
            >
              ت
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-[var(--color-text)] sm:text-base">
              {store.name}
            </span>
            {compactHeader ? null : (
              <span className="mt-0.5 block text-[9px] tracking-[0.12em] text-[var(--color-muted)]">
                {store.businessType ||
                  (store.templateId === "medical"
                    ? "سلامت و درمان"
                    : store.templateId === "tourism"
                      ? "سفر و گردشگری"
                      : "معرفی کسب‌وکار")}
              </span>
            )}
          </span>
        </Link>

        <nav className="flex shrink-0 items-center gap-2 sm:gap-4">
          <form
            className="relative hidden xl:block"
            onSubmit={(event) => {
              event.preventDefault();
              const value = search.trim();
              if (!value) return;
              const homePath = tenantHref(store, "/");
              router.push(`${homePath}?q=${encodeURIComponent(value)}#products`);
            }}
          >
            <SearchIcon />
            <input
              aria-label="جستجوی محصولات"
              className="h-10 w-52 rounded-xl border border-[var(--color-border)]/[0.09] bg-[var(--color-surface)]/[0.04] pr-10 pl-3 text-xs outline-none placeholder:text-[var(--color-muted)] focus:border-[var(--color-primary)]/50"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="جستجو در فروشگاه..."
              value={search}
            />
            <button
              aria-label="جستجو در Google"
              className="absolute left-1 top-1 flex h-8 w-8 items-center justify-center rounded-lg text-[10px] text-[var(--color-muted)] hover:bg-[var(--color-surface)]/[0.06]"
              onClick={() => {
                if (!search.trim()) return;
                const site = store.domain ? `site:${store.domain} ` : "";
                window.open(
                  `https://www.google.com/search?q=${encodeURIComponent(`${site}${search.trim()}`)}`,
                  "_blank",
                  "noopener,noreferrer",
                );
              }}
              title="جستجو در Google"
              type="button"
            >
              G
            </button>
          </form>
          {hasEcommerce && categories.length ? (
            <details className="relative hidden sm:block">
              <summary className="cursor-pointer list-none text-sm text-[var(--color-muted)] hover:text-[var(--color-primary)]">
                دسته‌بندی‌ها
              </summary>
              <div className="absolute right-0 top-full z-40 mt-4 max-h-[70vh] min-w-56 overflow-y-auto rounded-xl border border-[var(--color-border)]/10 bg-[var(--color-surface)] p-3 shadow-xl">
                <CategoryTree categories={categories} parentId={null} store={store} />
              </div>
            </details>
          ) : null}
          {hasEcommerce ? <Link
            className="hidden text-sm text-[var(--color-muted)] transition hover:text-[var(--color-primary)] sm:inline-flex"
            href={tenantHref(store, "/#products")}
          >
            محصولات
          </Link> : null}
          {store.enabledModules.includes("articles") ? <Link
            className="hidden items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm text-[var(--color-muted)] transition hover:bg-[var(--color-surface)]/[0.05] hover:text-[var(--color-primary)] lg:inline-flex"
            href={tenantHref(store, "/articles")}
          >
            <BookIcon />
            مقالات
          </Link> : null}
          {store.enabledModules.includes("reels") ? <Link
            className="hidden items-center gap-1.5 rounded-xl px-2.5 py-2 text-sm text-[var(--color-muted)] transition hover:bg-[var(--color-surface)]/[0.05] hover:text-[var(--color-primary)] lg:inline-flex"
            href={tenantHref(store, "/reels")}
          >
            <VideoIcon />
            ریلز
          </Link> : null}
          {hasEcommerce ? <Link
            aria-label="علاقه‌مندی‌ها"
            className="flex items-center rounded-xl border border-[var(--color-border)]/[0.09] px-3 py-2.5 text-[var(--color-primary)] transition hover:border-[var(--color-primary)]/40 sm:inline-flex"
            href="/wishlist"
          >
            ♡
          </Link> : null}
          {store.enabledModules.includes("gallery") ? <Link
            className="hidden text-sm text-[var(--color-muted)] transition hover:text-[var(--color-primary)] sm:inline-flex"
            href={tenantHref(store, "/custom-order")}
          >
            سفارش اختصاصی
          </Link> : null}
          {store.enabledModules.includes("contact") ? <Link
            className="hidden text-sm text-[var(--color-muted)] transition hover:text-[var(--color-primary)] lg:inline-flex"
            href={tenantHref(store, "/contact")}
          >
            تماس با ما
          </Link> : null}
          {hasEcommerce ? <Link
            className="flex items-center gap-2 rounded-xl border border-[var(--color-border)]/[0.09] px-3 py-2.5 text-sm text-[var(--color-text)] transition hover:border-[var(--color-primary)]/40 hover:text-[var(--color-primary)] sm:px-4"
            href="/cart"
          >
            <CartIcon />
            <span className="hidden sm:inline">سبد خرید</span>
            <span className="flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-primary)] px-1 text-[10px] font-bold text-[var(--color-bg)]">
              {itemCount.toLocaleString("fa-IR")}
            </span>
          </Link> : null}
          {(store.enabledModules.includes("articles") ||
            store.enabledModules.includes("reels") ||
            (hasEcommerce && categories.length > 0)) ? (
            <button
              aria-expanded={mobileMenuOpen}
              aria-label="باز کردن منوی فروشگاه"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--color-border)]/[0.09] text-[var(--color-text)] md:hidden"
              onClick={() => setMobileMenuOpen((open) => !open)}
              type="button"
            >
              <MenuIcon />
            </button>
          ) : null}
          <Link
            className="hidden rounded-xl bg-[var(--color-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--color-bg)] transition hover:bg-[var(--color-primary)] md:inline-flex"
            href="/login"
          >
            ورود / حساب
          </Link>
        </nav>
      </div>
      {mobileMenuOpen ? (
        <nav
          aria-label="منوی موبایل فروشگاه"
          className="border-t border-[var(--color-border)]/[0.07] bg-[var(--color-bg)] px-5 py-3 md:hidden"
        >
          <div className={`mx-auto max-w-7xl gap-2 ${mobileMenuClassName}`}>
            {hasEcommerce ? (
              <Link
                className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm text-[var(--color-muted)]"
                href={tenantHref(store, "/#products")}
                onClick={() => setMobileMenuOpen(false)}
              >
                <GridIcon />
                محصولات
              </Link>
            ) : null}
            {store.enabledModules.includes("articles") ? (
              <Link
                className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm text-[var(--color-muted)]"
                href={tenantHref(store, "/articles")}
                onClick={() => setMobileMenuOpen(false)}
              >
                <BookIcon />
                مقالات
              </Link>
            ) : null}
            {store.enabledModules.includes("reels") ? (
              <Link
                className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm text-[var(--color-muted)]"
                href={tenantHref(store, "/reels")}
                onClick={() => setMobileMenuOpen(false)}
              >
                <VideoIcon />
                ریلز
              </Link>
            ) : null}
            {store.enabledModules.includes("contact") ? (
              <Link
                className="flex items-center gap-2 rounded-xl px-3 py-3 text-sm text-[var(--color-muted)]"
                href={tenantHref(store, "/contact")}
                onClick={() => setMobileMenuOpen(false)}
              >
                تماس با ما
              </Link>
            ) : null}
            {hasEcommerce && categories.length ? (
              <div className={`${mobileCategoriesSpan} rounded-xl border border-[var(--color-border)]/[0.08] p-2`}>
                <p className="px-3 py-2 text-xs font-semibold text-[var(--color-muted)]">دسته‌بندی‌ها</p>
                <CategoryTree categories={categories} parentId={null} store={store} />
              </div>
            ) : null}
          </div>
        </nav>
      ) : null}
      {store.enabledModules.includes("articles") ||
      store.enabledModules.includes("reels") ? (
        <nav
          aria-label="منوی محتوایی"
          className="flex items-center justify-center gap-2 border-t border-[var(--color-border)]/[0.06] px-4 py-2 lg:hidden"
        >
          {store.enabledModules.includes("articles") ? (
            <Link
              className="flex min-w-24 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs text-[var(--color-muted)] transition hover:bg-[var(--color-surface)]/[0.05] hover:text-[var(--color-primary)]"
              href={tenantHref(store, "/articles")}
            >
              <BookIcon />
              مقالات
            </Link>
          ) : null}
          {store.enabledModules.includes("reels") ? (
            <Link
              className="flex min-w-24 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs text-[var(--color-muted)] transition hover:bg-[var(--color-surface)]/[0.05] hover:text-[var(--color-primary)]"
              href={tenantHref(store, "/reels")}
            >
              <VideoIcon />
              ریلز
            </Link>
          ) : null}
        </nav>
      ) : null}
      {store.show_header_widget !== false &&
      store.show_header_widget !== 0 ? (
        <LivePriceWidget
          enabledCurrencies={store.enabled_currencies}
          preferGold={store.enabledModules.includes("gold_prices")}
          showWidget
        />
      ) : null}
    </header>
  );
}

function CategoryTree({
  categories,
  parentId,
  store,
  ancestors = [],
}: {
  categories: StorefrontCategory[];
  parentId: string | null;
  store: StorefrontStore;
  ancestors?: string[];
}) {
  return categories
    .filter((category) => category.parentId === parentId && !ancestors.includes(category.id))
    .map((category) => (
      <div className={parentId ? "pr-4" : "py-1"} key={category.id}>
        <CategoryLink category={category} store={store} />
        <CategoryTree
          ancestors={[...ancestors, category.id]}
          categories={categories}
          parentId={category.id}
          store={store}
        />
      </div>
    ));
}

function CategoryLink({
  category,
  store,
}: {
  category: StorefrontCategory;
  store: StorefrontStore;
}) {
  const filter = categoryFilterValue(category);
  return (
    <Link
      className="block rounded-lg px-3 py-2 text-xs text-[var(--color-muted)] hover:bg-[var(--color-surface)]/[0.05] hover:text-[var(--color-primary)]"
      href={`${tenantHref(store, "/")}?category=${encodeURIComponent(filter)}#products`}
    >
      {category.name}
    </Link>
  );
}

function CartIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      viewBox="0 0 20 20"
    >
      <path
        d="M2.5 3.5h2l1.8 9.1a1.5 1.5 0 0 0 1.5 1.2h7.1a1.5 1.5 0 0 0 1.5-1.2L17.5 7H5.1M8 17h.01M14 17h.01"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-muted)]" fill="none" viewBox="0 0 24 24">
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="m16 16 4 4" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" />
    </svg>
  );
}

function BookIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24">
      <path d="M4 5.5c3.5-1 6-.4 8 1v13c-2-1.4-4.5-2-8-1v-13Zm16 0c-3.5-1-6-.4-8 1v13c2-1.4 4.5-2 8-1v-13Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.5" />
    </svg>
  );
}

function VideoIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24">
      <rect height="14" rx="3" stroke="currentColor" strokeWidth="1.5" width="14" x="3" y="5" />
      <path d="m17 10 4-2v8l-4-2" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.5" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24">
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    </svg>
  );
}

function GridIcon() {
  return (
    <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24">
      <rect height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5" width="6" x="3" y="3" />
      <rect height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5" width="6" x="15" y="3" />
      <rect height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5" width="6" x="3" y="15" />
      <rect height="6" rx="1.5" stroke="currentColor" strokeWidth="1.5" width="6" x="15" y="15" />
    </svg>
  );
}
