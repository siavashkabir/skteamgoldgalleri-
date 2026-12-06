import "server-only";

import type { StorefrontStore } from "@/lib/storefront-types";
import { isThemeColor } from "@/lib/theme-settings";
import { readOverrides, type SiteOverrides } from "./store";

const COLOR_KEYS = ["primary", "background", "text", "accent", "card"] as const;

function mergeTheme(
  current: StorefrontStore["themeSettings"],
  theme: Record<string, string> | undefined,
): StorefrontStore["themeSettings"] {
  if (!theme) return current;
  const next = { ...current };
  for (const key of COLOR_KEYS) {
    const value = theme[key];
    if (typeof value === "string" && isThemeColor(value)) next[key] = value;
  }
  return next;
}

export function applyOverridesToStore(
  store: StorefrontStore,
  overrides: SiteOverrides,
): StorefrontStore {
  if (!overrides || Object.keys(overrides).length === 0) return store;
  return {
    ...store,
    name: overrides.name || store.name,
    description: overrides.description ?? store.description,
    heroTitle: overrides.heroTitle ?? store.heroTitle,
    heroSubtitle: overrides.heroSubtitle ?? store.heroSubtitle,
    logoUrl: overrides.logoUrl || store.logoUrl,
    menu: overrides.menu && overrides.menu.length > 0 ? overrides.menu : store.menu,
    customCss: overrides.customCss ?? store.customCss,
    themeSettings: mergeTheme(store.themeSettings, overrides.theme),
  };
}

/** Reads the approved overrides of a shop. Never throws: the store still renders. */
export async function withApprovedOverrides(
  store: StorefrontStore,
): Promise<StorefrontStore> {
  try {
    return applyOverridesToStore(store, await readOverrides(store.id));
  } catch (error) {
    console.error("Applying AI overrides failed", error);
    return store;
  }
}
