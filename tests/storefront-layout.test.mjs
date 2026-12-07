import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_STOREFRONT_LAYOUT,
  DEFAULT_THEME_SETTINGS,
  STOREFRONT_LAYOUT_SECTIONS,
  assertStorefrontLayoutPatch,
  getEffectiveThemeSettings,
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
