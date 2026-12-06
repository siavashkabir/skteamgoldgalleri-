import type { Metadata } from "next";
import type { StorefrontStore } from "@/lib/storefront-types";
import { isValidTenantDomain, normalizeTenantHost } from "@/lib/tenant-domain";

export function storefrontOrigin(store: StorefrontStore): string | null {
  const input = store.domain?.trim();
  if (!input) return null;
  const hasScheme = /^https?:\/\//i.test(input);
  if (
    (hasScheme && !/^https?:\/\/[^/?#]+\/?$/i.test(input)) ||
    (!hasScheme && /[/?#]/.test(input))
  ) return null;
  const domain = normalizeTenantHost(input);
  if (
    !domain ||
    domain === "skteam.ir" || domain === "www.skteam.ir" || domain === "panel.skteam.ir" ||
    !isValidTenantDomain(domain)
  ) return null;
  return `https://${domain}`;
}

export function storefrontMetadata(
  store: StorefrontStore,
  options: { path?: string; title?: string; description?: string; image?: string | null } = {},
): Metadata {
  const origin = storefrontOrigin(store);
  const url = origin ? `${origin}${options.path ?? "/"}` : undefined;
  const title = options.title ? `${options.title} | ${store.name}` : store.name;
  const businessType = store.businessType?.trim();
  const readableBusinessType = businessType && businessType !== "general" && !businessType.includes("_")
    ? businessType
    : null;
  const description = (options.description || store.showcaseDescription || store.description ||
    [store.name, readableBusinessType].filter(Boolean).join(" - "))
    .replace(/\s+/g, " ").trim().slice(0, 300);
  const image = safeImageUrl(options.image ?? store.logoUrl);
  return {
    title,
    description,
    robots: { index: Boolean(url) && store.status !== "suspended", follow: store.status !== "suspended" },
    ...(url ? { alternates: { canonical: url } } : {}),
    openGraph: {
      type: "website", locale: "fa_IR", siteName: store.name, title, description,
      ...(url ? { url } : {}),
      ...(image ? { images: [image] } : {}),
    },
    twitter: { card: image ? "summary_large_image" : "summary", title, description, ...(image ? { images: [image] } : {}) },
  };
}

export function serializeStructuredData(value: object): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function safeImageUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}
