import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import {
  getStoreBySlug,
  getStorefrontCatalog,
  getStorefrontCustomerState,
} from "@/lib/storefront-data";
import {
  getBusinessConfig,
  type BusinessHeroStyle,
} from "@/lib/business-categories";
import ProductCatalog from "../product-catalog";
import PriceCalculator from "../price-calculator";
import PriceTrends from "../price-trends";
import TrustBadges from "../trust-badges";
import HeroSection from "../hero-section";
import { getTerminology } from "@/config/terminology";
import { storefrontCopyValue } from "@/lib/storefront-copy";
import { tenantHref } from "@/lib/tenant-href";
import type { StorefrontLayoutSection } from "@/lib/theme-settings";
import BookingForm from "./booking-form";


export default function StorefrontPage(props: PageProps<"/[tenant_slug]">) {
  return (
    <Suspense
      fallback={
        <main className="min-h-[65vh] bg-[var(--color-bg)]" aria-busy="true" />
      }
    >
      <StorefrontContent params={props.params} />
    </Suspense>
  );
}

async function StorefrontContent({
  params,
}: {
  params: Promise<{ tenant_slug: string }>;
}) {
  const { tenant_slug: slug } = await params;
  let store = null;
  try {
    store = await getStoreBySlug(slug);
  } catch (error) {
    console.error("Could not load storefront settings:", error);
  }
  if (!store) {
    notFound();
  }
  let catalog: Awaited<ReturnType<typeof getStorefrontCatalog>> = {
    categories: [],
    products: [],
  };
  let customerState = null;
  try {
    [catalog, customerState] = await Promise.all([
      getStorefrontCatalog(store.id),
      getStorefrontCustomerState(store.id),
    ]);
  } catch (error) {
    console.error("Could not load storefront catalog:", error);
  }
  const isCorporate =
    store.templateId === "corporate" ||
    store.enabledModules.includes("corporate");
  const hasEcommerce =
    store.enabledModules.includes("ecommerce") && !isCorporate;
  const hasBooking =
    store.enabledModules.includes("booking") ||
    store.enabledModules.includes("tourism");
  const hasGallery = store.enabledModules.includes("gallery");
  const hasGold = store.enabledModules.includes("gold_prices");
  const storefrontLayout = store.themeSettings.layout;
  const sectionOrder = (section: StorefrontLayoutSection) =>
    storefrontLayout.sectionOrder.indexOf(section);
  const sectionVisible = (section: StorefrontLayoutSection) =>
    !storefrontLayout.hiddenSections.includes(section);
  const t = getTerminology(store.businessType, undefined, {
    allProducts: store.themeSettings.copy.allProducts,
    featuredProducts: store.themeSettings.copy.featuredProducts,
  });
  const galleryImages = catalog.products.flatMap((product) =>
    [...product.images, ...(product.imageUrl ? [product.imageUrl] : [])].map(
      (src) => ({ src, alt: product.name }),
    ),
  ).filter((image, index, list) =>
    list.findIndex((candidate) => candidate.src === image.src) === index,
  );
  const businessConfig = getBusinessConfig(store.businessType);
  const heroStyle: BusinessHeroStyle =
    businessConfig?.hero_style ??
    (hasGold
      ? "jewel"
      : ({
          medical: "wellness",
          tourism: "craft",
          corporate: "tech",
          luxury: "jewel",
          minimal: "retail",
          classic: "craft",
        } as const)[store.templateId]);
  const heroBadge = storefrontCopyValue(
    store.themeSettings.copy,
    "heroBadge",
    store.templateId === "medical"
      ? "مراقبت و سلامت"
      : store.templateId === "tourism"
        ? "مقصد بعدی شما"
        : isCorporate
          ? "راهکارهای حرفه‌ای"
          : businessConfig?.label ?? (hasGold ? "اصالت، ظرافت، ماندگاری" : store.name),
  );
  const heroSubtitle =
    store.heroSubtitle ||
    businessConfig?.content.hero_subtitle ||
    (store.templateId === "tourism"
      ? "تجربه‌ای فراموش‌نشدنی"
      : isCorporate
        ? "از تخصص تا نتیجه"
        : hasGold
          ? "زیباییِ ماندگار"
          : "به وب‌سایت رسمی ما خوش آمدید");
  const heroDescription =
    store.description ||
    businessConfig?.content.description ||
    (hasGold
      ? "کالکشن منتخب طلا و جواهر را با دقتی درخور لحظه‌های خاص زندگی کشف کنید."
      : "خدمات و اطلاعات کسب‌وکار ما را در همین صفحه ببینید و با ما در تماس باشید.");

  return (
    <div className="flex flex-col">
      <div style={{ order: sectionOrder("hero") }}>
      <HeroSection
        badge={heroBadge}
        ctaHref={
          hasEcommerce
            ? "#products"
            : hasBooking
              ? "#booking"
              : hasGallery
                ? "#gallery"
                : tenantHref(store, "/contact")
        }
        ctaLabel={storefrontCopyValue(
          store.themeSettings.copy,
          "heroCta",
          hasEcommerce
            ? t("viewProducts")
            : hasBooking
              ? "رزرو نوبت"
              : hasGallery
                ? "دیدن گالری"
                : "تماس با ما",
        )}
        description={heroDescription}
        heroStyle={heroStyle}
        imageAlt={store.name}
        imageUrl={store.themeSettings.bgImageUrl ?? null}
        subtitle={heroSubtitle}
        title={store.heroTitle || store.name}
        align={storefrontLayout.heroAlign}
        size={storefrontLayout.heroSize}
      />
      </div>

      {hasEcommerce && sectionVisible("trust") ? (
        <div style={{ order: sectionOrder("trust") }}>
          <TrustBadges copy={store.themeSettings.copy} />
        </div>
      ) : null}

      {hasGold && sectionVisible("goldPrices") ? (
        <section
          className="mx-auto grid w-full max-w-7xl gap-5 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[1.25fr_0.75fr]"
          style={{ order: sectionOrder("goldPrices") }}
        >
          <PriceTrends
            chartColor={store.chart_color ?? undefined}
            chartType={store.chart_type ?? undefined}
            showChart={store.show_chart !== false && store.show_chart !== 0}
          />
          <PriceCalculator />
        </section>
      ) : null}

      {hasEcommerce && sectionVisible("products") ? <section
        className="mx-auto w-full max-w-7xl px-5 py-14 sm:px-8 sm:py-16"
        id="products"
        style={{ order: sectionOrder("products") }}
      >
        <div className="mb-8 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="mb-2 text-xs font-medium tracking-wide text-[var(--color-primary)]">
              {t("featuredProducts")}
            </p>
            <h2 className="text-2xl font-semibold sm:text-3xl">{t("featuredProducts")}</h2>
          </div>
          <p className="text-xs text-[var(--color-muted)]">
            {catalog.products.length.toLocaleString("fa-IR")}{" "}
            {storefrontCopyValue(
              store.themeSettings.copy,
              "productsCount",
              "محصول قابل مشاهده",
            )}
          </p>
        </div>

        <ProductCatalog
          categories={catalog.categories}
          isCustomer={Boolean(customerState)}
          products={catalog.products}
          store={store}
          wishlistedProductIds={customerState?.wishlistedProductIds}
        />
      </section> : null}

      {hasGallery && sectionVisible("gallery") ? (
        <section
          className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-8"
          id="gallery"
          style={{ order: sectionOrder("gallery") }}
        >
          <h2 className="mb-6 text-2xl font-semibold">
            {storefrontCopyValue(
              store.themeSettings.copy,
              "galleryTitle",
              "گالری تصاویر",
            )}
          </h2>
          {galleryImages.length ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {galleryImages.map((image, index) => (
                <Image
                  alt={image.alt}
                  className="aspect-square w-full rounded-2xl object-cover"
                  height={480}
                  key={`${image.src}-${index}`}
                  src={image.src}
                  unoptimized
                  width={480}
                />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-[var(--color-border)]/[0.08] bg-[var(--color-surface)] p-8 text-sm text-[var(--color-muted)]">
              {storefrontCopyValue(
                store.themeSettings.copy,
                "galleryEmpty",
                "هنوز تصویری برای نمایش ثبت نشده است.",
              )}
            </p>
          )}
        </section>
      ) : null}

      {hasBooking && sectionVisible("booking") ? (
        <section
          className="border-y border-[var(--color-border)]/[0.07] bg-[var(--color-surface)]"
          id="booking"
          style={{ order: sectionOrder("booking") }}
        >
          <div className="mx-auto max-w-4xl px-5 py-12 sm:px-8">
            <h2 className="text-2xl font-semibold">
              {storefrontCopyValue(
                store.themeSettings.copy,
                "bookingTitle",
                store.templateId === "medical" ? "درخواست نوبت" : store.templateId === "tourism" ? "درخواست مشاوره سفر" : "ثبت درخواست",
              )}
            </h2>
            <p className="mb-6 mt-2 text-sm leading-7 text-[var(--color-muted)]">
              {storefrontCopyValue(
                store.themeSettings.copy,
                "bookingDescription",
                "اطلاعات تماس خود را وارد کنید تا برای هماهنگی با شما تماس بگیریم.",
              )}
            </p>
            <BookingForm tenantSlug={store.slug} />
          </div>
        </section>
      ) : null}

      {hasEcommerce && sectionVisible("quality") ? <section
        className="border-y border-[var(--color-border)]/[0.05] bg-[var(--color-surface)]"
        style={{ order: sectionOrder("quality") }}
      >
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 py-8 sm:px-8 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="font-semibold text-[var(--color-text)]">
              {storefrontCopyValue(
                store.themeSettings.copy,
                "qualityTitle",
                "انتخابی ارزشمند، تجربه‌ای مطمئن",
              )}
            </p>
            <p className="mt-1.5 text-xs leading-6 text-[var(--color-muted)]">
              {storefrontCopyValue(
                store.themeSettings.copy,
                "qualityDescription",
                "هر قطعه با توجه به زیبایی و کیفیت انتخاب شده است.",
              )}
            </p>
          </div>
          <Link
            className="w-fit rounded-xl border border-[var(--color-primary)]/30 px-4 py-2.5 text-xs font-medium text-[var(--color-primary)] transition hover:bg-[var(--color-primary)]/[0.08]"
            href="/cart"
          >
            {storefrontCopyValue(
              store.themeSettings.copy,
              "qualityCta",
              "رفتن به سبد خرید",
            )}
          </Link>
        </div>
      </section> : null}
    </div>
  );
}
