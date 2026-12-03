import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DEFAULT_THEME_SETTINGS,
  getEffectiveThemeSettings,
  getTemplateThemePreset,
  parseThemeSettings,
} from "../src/lib/theme-settings.ts";

test("every storefront template resolves to its own default palette", () => {
  const expectedPrimary = {
    luxury: "#d4af37",
    minimal: "#20242a",
    classic: "#6e1d2a",
    medical: "#247a9b",
    tourism: "#e46b36",
    corporate: "#183b66",
  };

  for (const [templateId, primary] of Object.entries(expectedPrimary)) {
    const effective = getEffectiveThemeSettings(
      templateId,
      DEFAULT_THEME_SETTINGS,
    );
    assert.equal(effective.primary, primary, templateId);
    assert.equal(effective.useTemplatePalette, true, templateId);
  }
});

test("custom colors remain exact regardless of selected template", () => {
  const custom = {
    ...DEFAULT_THEME_SETTINGS,
    paletteMode: "custom",
    useTemplatePalette: false,
    primary: "#123456",
    background: "#f1f2f3",
  };

  for (const templateId of [
    "luxury",
    "minimal",
    "classic",
    "medical",
    "tourism",
    "corporate",
  ]) {
    const effective = getEffectiveThemeSettings(templateId, custom);
    assert.equal(effective.primary, "#123456", templateId);
    assert.equal(effective.background, "#f1f2f3", templateId);
  }
});

test("legacy default colors are treated as template presets", () => {
  const legacy = parseThemeSettings("{}");
  assert.equal(legacy.paletteMode, "preset");
  assert.equal(
    getEffectiveThemeSettings("minimal", legacy).background,
    "#ffffff",
  );
  assert.equal(getTemplateThemePreset("medical").primary, "#247a9b");
  assert.notEqual(
    getTemplateThemePreset("medical").muted,
    getTemplateThemePreset("luxury").muted,
  );
  assert.notEqual(
    getTemplateThemePreset("classic").border,
    getTemplateThemePreset("corporate").border,
  );
});

test("storefront copy overrides are parsed and preserved by template themes", () => {
  const settings = parseThemeSettings(
    JSON.stringify({
      copy: {
        allProducts: "نمایش تمام قطعات",
        qualityDescription: "قطعات اصلی و با ضمانت",
        unknown: "نباید ذخیره شود",
      },
    }),
  );

  assert.equal(settings.copy.allProducts, "نمایش تمام قطعات");
  assert.equal(settings.copy.qualityDescription, "قطعات اصلی و با ضمانت");
  assert.equal("unknown" in settings.copy, false);
  assert.deepEqual(
    getEffectiveThemeSettings("minimal", settings).copy,
    settings.copy,
  );
});
