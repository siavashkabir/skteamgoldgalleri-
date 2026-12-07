import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_STOREFRONT_LAYOUT,
  DEFAULT_THEME_SETTINGS,
  STOREFRONT_LAYOUT_SECTIONS,
  STOREFRONT_NAV_ITEMS,
  assertStorefrontLayoutPatch,
  getEffectiveThemeSettings,
  mergeStorefrontLayout,
  parseStorefrontLayout,
  parseThemeSettings,
} from "../src/lib/theme-settings.ts";

test("default layout keeps every storefront section visible in page order", () => {
  assert.deepEqual(
    DEFAULT_STOREFRONT_LAYOUT.sectionOrder,
    [...STOREFRONT_LAYOUT_SECTIONS],
  );
  assert.deepEqual(DEFAULT_STOREFRONT_LAYOUT.hiddenSections, []);
  assert.equal(DEFAULT_STOREFRONT_LAYOUT.headerSticky, true);
  assert.equal(DEFAULT_STOREFRONT_LAYOUT.heroAlign, "start");
  assert.equal(DEFAULT_STOREFRONT_LAYOUT.heroSize, "md");
});

test("stored layout is normalized and never throws on bad values", () => {
  const parsed = parseStorefrontLayout(
    JSON.stringify({
      headerDensity: "tiny",
      menuAlign: "middle",
      mobileMenuColumns: 4,
      heroAlign: "center",
      sectionOrder: ["products", "hero", "unknown", "products"],
      hiddenSections: ["reels", "gallery"],
    }),
  );

  assert.equal(parsed.headerDensity, "comfortable");
  assert.equal(parsed.menuAlign, "end");
  assert.equal(parsed.mobileMenuColumns, 2);
  assert.equal(parsed.heroAlign, "center");
  assert.deepEqual(parsed.sectionOrder.slice(0, 3), ["products", "hero", "trust"]);
  assert.equal(parsed.sectionOrder.length, STOREFRONT_LAYOUT_SECTIONS.length);
  assert.deepEqual(parsed.hiddenSections, ["gallery"]);
  assert.deepEqual(parseStorefrontLayout("not-json"), {
    ...DEFAULT_STOREFRONT_LAYOUT,
    sectionOrder: [...STOREFRONT_LAYOUT_SECTIONS],
  });
});

test("layout proposals from the assistant are strictly validated", () => {
  assert.deepEqual(
    assertStorefrontLayoutPatch({ heroAlign: "center", heroSize: "lg" }),
    { heroAlign: "center", heroSize: "lg" },
  );
  assert.deepEqual(
    assertStorefrontLayoutPatch({
      sectionOrder: ["products", "hero"],
      hiddenSections: ["quality"],
    }),
    { sectionOrder: ["products", "hero"], hiddenSections: ["quality"] },
  );

  for (const invalid of [
    { color: "#fff" },
    { heroAlign: "top" },
    { heroSize: 12 },
    { headerSticky: "yes" },
    { mobileMenuColumns: 3 },
    { sectionOrder: ["products", "products"] },
    { sectionOrder: ["carousel"] },
    { sectionOrder: [] },
    { hiddenSections: "products" },
    {},
  ]) {
    assert.throws(() => assertStorefrontLayoutPatch(invalid), Error, JSON.stringify(invalid));
  }
});

test("default menu shows every storefront nav item with its default label", () => {
  assert.deepEqual(
    DEFAULT_STOREFRONT_LAYOUT.nav.items.map((item) => item.id),
    [...STOREFRONT_NAV_ITEMS],
  );
  assert.ok(
    DEFAULT_STOREFRONT_LAYOUT.nav.items.every(
      (item) => item.label === null && item.visible === true,
    ),
  );
  assert.equal(DEFAULT_STOREFRONT_LAYOUT.nav.mobileMenu, "auto");
});

test("stored menu is repaired without dropping items", () => {
  const parsed = parseStorefrontLayout({
    nav: {
      mobileMenu: "sometimes",
      items: [
        { id: "reels", label: "  کلیپ‌ها  ", visible: false },
        { id: "unknown-link", label: "x" },
        { id: "reels", label: "تکراری" },
        { id: "articles", label: "<b>بلاگ</b>" },
      ],
    },
  });

  assert.equal(parsed.nav.mobileMenu, "auto");
  assert.deepEqual(parsed.nav.items[0], { id: "reels", label: "کلیپ‌ها", visible: false });
  assert.equal(parsed.nav.items[1].id, "articles");
  assert.equal(parsed.nav.items[1].label, null);
  assert.equal(parsed.nav.items.length, STOREFRONT_NAV_ITEMS.length);
  assert.deepEqual(
    parsed.nav.items.map((item) => item.id).sort(),
    [...STOREFRONT_NAV_ITEMS].sort(),
  );
});

test("menu proposals from the assistant are strictly validated", () => {
  assert.deepEqual(
    assertStorefrontLayoutPatch({
      nav: { items: [{ id: "articles", label: "بلاگ" }], mobileMenu: "always" },
    }),
    { nav: { items: [{ id: "articles", label: "بلاگ" }], mobileMenu: "always" } },
  );
  assert.deepEqual(
    assertStorefrontLayoutPatch({ nav: { items: [{ id: "reels", visible: false }] } }),
    { nav: { items: [{ id: "reels", visible: false }] } },
  );
  assert.deepEqual(assertStorefrontLayoutPatch({ nav: { order: ["contact", "cart"] } }), {
    nav: { order: ["contact", "cart"] },
  });
  assert.deepEqual(
    assertStorefrontLayoutPatch({ nav: { items: [{ id: "articles", label: null }] } }),
    { nav: { items: [{ id: "articles", label: null }] } },
  );

  for (const invalid of [
    { nav: {} },
    { nav: { items: [] } },
    { nav: { items: [{ id: "blog", label: "بلاگ" }] } },
    { nav: { items: [{ id: "articles", label: "<script>" }] } },
    { nav: { items: [{ id: "articles", label: "ا".repeat(40) }] } },
    { nav: { items: [{ id: "articles", visible: "no" }] } },
    { nav: { items: [{ id: "articles" }, { id: "articles" }] } },
    { nav: { items: [{ id: "articles", href: "https://x.test" }] } },
    { nav: { order: ["articles", "articles"] } },
    { nav: { order: [] } },
    { nav: { mobileMenu: "yes" } },
    { nav: { theme: "dark" } },
  ]) {
    assert.throws(() => assertStorefrontLayoutPatch(invalid), Error, JSON.stringify(invalid));
  }
});

test("menu patches merge into the layout without touching other settings", () => {
  const base = parseStorefrontLayout({ heroAlign: "center" });
  const renamed = mergeStorefrontLayout(base, {
    nav: { items: [{ id: "articles", label: "بلاگ" }] },
  });
  assert.equal(renamed.heroAlign, "center");
  assert.equal(renamed.nav.items.length, base.nav.items.length);
  assert.equal(
    renamed.nav.items.find((item) => item.id === "articles").label,
    "بلاگ",
  );
  assert.equal(renamed.nav.items.find((item) => item.id === "reels").label, null);
  assert.deepEqual(renamed.sectionOrder, base.sectionOrder);

  const hidden = mergeStorefrontLayout(base, { nav: { items: [{ id: "reels", visible: false }] } });
  assert.equal(hidden.nav.items.find((item) => item.id === "reels").visible, false);
  assert.equal(hidden.nav.items.find((item) => item.id === "articles").visible, true);

  const reordered = mergeStorefrontLayout(base, {
    nav: { order: ["contact", "cart"], mobileMenu: "always" },
  });
  assert.deepEqual(
    reordered.nav.items.slice(0, 2).map((item) => item.id),
    ["contact", "cart"],
  );
  assert.equal(reordered.nav.items.length, base.nav.items.length);
  assert.equal(reordered.nav.mobileMenu, "always");

  const cleared = mergeStorefrontLayout(renamed, {
    nav: { items: [{ id: "articles", label: null }] },
  });
  assert.equal(cleared.nav.items.find((item) => item.id === "articles").label, null);
});

test("theme settings carry the layout through parsing and template palettes", () => {
  const settings = parseThemeSettings(
    JSON.stringify({
      heroAlign: "center",
      layout: { heroAlign: "center", sectionOrder: ["products", "hero"] },
    }),
  );
  assert.equal(settings.layout.heroAlign, "center");
  assert.deepEqual(settings.layout.sectionOrder.slice(0, 2), ["products", "hero"]);
  assert.deepEqual(settings.layout.hiddenSections, []);
  assert.equal(getEffectiveThemeSettings("minimal", settings).layout.heroAlign, "center");
  assert.deepEqual(
    parseThemeSettings("{}").layout,
    DEFAULT_THEME_SETTINGS.layout,
  );
});
