import type { CSSProperties, ReactNode } from "react";
import type { StorefrontCategory, StorefrontStore } from "@/lib/storefront-types";
import { getStorefrontBanner } from "@/lib/storefront-data";
import {
  resolveThemeSettings,
} from "@/lib/theme-settings";
import StorefrontFooter from "./storefront-footer";
import StorefrontHeader from "./storefront-header";
import { MarketPriceProvider } from "./market-price-context";
import { TerminologyProvider } from "@/config/terminology-context";
import StorefrontAssistant from "./storefront-assistant";

export default async function StorefrontFrame({
  children,
  store,
  categories = [],
  isPreview = false,
}: {
  children: ReactNode;
  store: StorefrontStore;
  categories?: StorefrontCategory[];
  isPreview?: boolean;
}) {
  const palette = resolveThemeSettings(store.templateId, store.themeSettings);
  const { bgImageUrl, bgOpacity } = palette;
  const banner = await getStorefrontBanner();
  const themeStyle = {
    "--color-primary": palette.primary,
    "--color-bg": palette.background,
    "--color-text": palette.text,
    "--color-accent": palette.accent,
    "--color-card": palette.card,
    "--color-surface": palette.surface,
    "--color-muted": palette.muted,
    "--color-border": palette.border,
    "--color-overlay": `color-mix(in srgb, ${palette.background} 88%, transparent)`,
  } as CSSProperties & {
    "--color-primary": string;
    "--color-bg": string;
    "--color-text": string;
    "--color-accent": string;
    "--color-card": string;
    "--color-surface": string;
    "--color-muted": string;
    "--color-border": string;
    "--color-overlay": string;
  };
  const warning = getSubscriptionWarning(store.status, store.expiryDate);

  return (
    <TerminologyProvider
      businessType={store.businessType}
      overrides={{
        allProducts: store.themeSettings.copy.allProducts,
        featuredProducts: store.themeSettings.copy.featuredProducts,
      }}
    >
      <MarketPriceGate
        enabled={
          Number(store.show_header_widget ?? 1) === 1
        }
        tenantId={store.id}
      >
        <div
        className={`storefront-theme template-${store.templateId} glass-${store.themeSettings.glassEffect} relative flex min-h-screen flex-col bg-[var(--color-bg)] text-[var(--color-text)]`}
        style={themeStyle}
      >
        {bgImageUrl ? (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
              style={{ backgroundImage: `url("${bgImageUrl.replaceAll('"', "%22")}")` }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none fixed inset-0 z-0 bg-black"
              style={{ opacity: bgOpacity / 100 }}
            />
          </>
        ) : null}
        <div className="relative z-10 flex min-h-screen flex-col">
          {banner ? (
            <div className="bg-[var(--color-primary)] px-4 py-2 text-center text-sm font-medium text-[var(--color-bg)]">
              {banner}
            </div>
          ) : null}
          {store.status === "suspended" ? (
            <main className="flex flex-1 items-center justify-center px-5 py-20">
              <section className="max-w-lg rounded-3xl border border-[var(--color-border)]/10 bg-[var(--color-card)] p-8 text-center shadow-2xl sm:p-12">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-primary)]/10 text-3xl text-[var(--color-primary)]">
                  ◌
                </span>
                <h1 className="mt-6 text-2xl font-semibold">فروشگاه موقتاً بسته است</h1>
                <p className="mt-3 text-sm leading-7 text-[var(--color-muted)]">
                  {store.name} در حال حاضر امکان پذیرش سفارش جدید را ندارد.
                  برای اطلاعات بیشتر با فروشگاه تماس بگیرید.
                </p>
              </section>
            </main>
          ) : (
            <>
              {warning ? (
                <div className="bg-amber-400/15 px-4 py-2 text-center text-xs text-amber-100">
                  {warning}
                </div>
              ) : null}
              {isPreview ? (
                <div className="bg-amber-500/90 px-4 py-2 text-center text-xs font-semibold text-[#1a1408]">
                  پیش‌نمایش موقت — تغییرات هنوز ذخیره نشده‌اند. برای اعمال، به پنل مستر ادمین برگردید.
                </div>
              ) : null}
              <StorefrontHeader categories={categories} store={store} />
              <main className="flex-1">{children}</main>
              <StorefrontFooter store={store} />
              {store.enabledModules.includes("ai") ? (
                <StorefrontAssistant tenantId={store.id} storeName={store.name} />
              ) : null}
            </>
          )}
        </div>
        </div>
      </MarketPriceGate>
    </TerminologyProvider>
  );
}

// Only gold tenants poll the gold price API.
function MarketPriceGate({
  enabled,
  children,
  tenantId,
}: {
  enabled: boolean;
  children: ReactNode;
  tenantId: string;
}) {
  return enabled ? <MarketPriceProvider tenantId={tenantId}>{children}</MarketPriceProvider> : children;
}

function getSubscriptionWarning(
  status: StorefrontStore["status"],
  expiryDate: string | null,
): string {
  if (status === "trial") return "";
  if (!expiryDate) {
    return "";
  }
  const daysUntilExpiry = Math.ceil(
    (new Date(`${expiryDate}T23:59:59`).getTime() - Date.now()) /
      (24 * 60 * 60 * 1000),
  );
  if (Number.isNaN(daysUntilExpiry) || daysUntilExpiry > 7) {
    return "";
  }
  return daysUntilExpiry < 0
    ? "مهلت اشتراک این فروشگاه به پایان رسیده است."
    : `اشتراک این فروشگاه تا ${daysUntilExpiry.toLocaleString("fa-IR")} روز دیگر به پایان می‌رسد.`;
}
