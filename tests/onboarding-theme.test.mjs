import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import Module from "node:module";
import path from "node:path";
import ts from "typescript";
import React from "react";
import { renderToReadableStream, renderToStaticMarkup } from "react-dom/server";
import { createClient } from "@libsql/client";
import { migrateTenantCommerce } from "../scripts/tenant-commerce-schema.mjs";

function loadTypeScript(file, mocks = {}) {
  const filename = path.resolve(file);
  const loaded = new Module(filename);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  const originalRequire = loaded.require.bind(loaded);
  loaded.require = (name) =>
    Object.hasOwn(mocks, name) ? mocks[name] : originalRequire(name);
  const output = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  loaded._compile(output, filename);
  return loaded.exports;
}

const decorations = loadTypeScript("src/lib/storefront-decorations.ts");
const intro = loadTypeScript("src/lib/storefront-intro.ts", {
  "./storefront-decorations": decorations,
});
const staffPermissions = loadTypeScript("src/lib/staff-permissions.ts");
const sessionCookie = loadTypeScript("src/lib/supabase/session-cookie.ts");
const seo = loadTypeScript("src/lib/storefront-seo.ts");
const mapNavigation = loadTypeScript("src/lib/map-navigation.ts");
const socialIcon = loadTypeScript("src/app/(storefront)/social-icon.tsx");
const theme = loadTypeScript("src/lib/theme-settings.ts", {
  "./storefront-decorations": decorations,
  "./storefront-intro": intro,
});

test("business type selector preserves existing values and submits a custom type", () => {
  const states = [];
  let index = 0;
  const { default: BusinessTypeField } = loadTypeScript("src/app/master-admin/business-type-field.tsx", {
    react: {
      useState(initial) {
        const current = index++;
        if (!(current in states)) states[current] = initial;
        return [states[current], (value) => { states[current] = value; }];
      },
    },
  });
  const render = () => {
    index = 0;
    return BusinessTypeField({ businessTypes: ["کتاب"], initialValue: "خدمات خاص", inputClass: "" });
  };
  const find = (element, type) => {
    if (!element || typeof element !== "object") return undefined;
    if (element.type === type) return element;
    return React.Children.toArray(element.props?.children)
      .map((child) => find(child, type))
      .find(Boolean);
  };

  let tree = render();
  assert.equal(find(tree, "select").props.value, "type:خدمات خاص");
  assert.equal(find(tree, "input").props.value, "خدمات خاص");
  find(tree, "select").props.onChange({ target: { value: "__other__" } });
  tree = render();
  assert.equal(find(tree, "input").props.name, "business_type");
  find(tree, "input").props.onChange({ target: { value: "فروش تجهیزات" } });
  tree = render();
  assert.equal(find(tree, "input").props.value, "فروش تجهیزات");
  find(tree, "select").props.onChange({ target: { value: "type:کتاب" } });
  tree = render();
  assert.equal(find(tree, "input").props.value, "کتاب");
});

test("theme preview follows each selected storefront template", () => {
  const { default: ThemeSettingsFields } = loadTypeScript(
    "src/app/master-admin/theme-settings-fields.tsx",
    {
      react: {
        useCallback: (callback) => callback,
        useEffect() {},
        useState: (initial) => [initial, () => {}],
      },
      "@/lib/theme-settings": theme,
      "@/lib/storefront-types": {},
      "@/lib/storefront-decorations": decorations,
      "@/app/(storefront)/storefront-decoration": () => null,
      "@/app/(storefront)/storefront-intro": () => null,
      "@/lib/storefront-intro": intro,
    },
  );
  const findPreview = (element) => {
    if (!element || typeof element !== "object") return null;
    if (element.props?.className?.split(" ").includes("template-preview")) {
      return element;
    }
    return React.Children.toArray(element.props?.children)
      .map(findPreview)
      .find(Boolean);
  };

  for (const templateId of [
    "luxury",
    "minimal",
    "classic",
    "medical",
    "tourism",
    "corporate",
  ]) {
    const preview = findPreview(
      ThemeSettingsFields({ templateId, defaultValue: theme.DEFAULT_THEME_SETTINGS }),
    );
    assert.ok(preview, `missing preview for ${templateId}`);
    assert.ok(
      preview.props.className.split(" ").includes(`template-${templateId}`),
      `preview did not select ${templateId}`,
    );
  }
});

function adminContextFor({ confirmed = true, profile = null } = {}) {
  const tenant = {
    id: "store-id", name: "Store", enabled_modules: "[]",
    business_type: "general", kyc_data: "{}", license_url: null,
    legal_agreed_at: null,
  };
  const user = {
    id: "user-id", email: "owner@example.com",
    email_confirmed_at: confirmed ? "2026-01-01T00:00:00Z" : null,
  };
  return loadTypeScript("src/lib/admin-context.ts", {
    "server-only": {},
    "next/navigation": {
      redirect(url) { throw new Error(`redirect:${url}`); },
      notFound() { throw new Error("not found"); },
    },
    "@/lib/db": { db: {
      async execute({ sql }) {
        return { rows: sql.includes("FROM profiles p") ? (profile ? [profile] : []) : [tenant] };
      },
    } },
    "@/lib/supabase/server": {
      async createSupabaseServerClient() {
        return { auth: {
          async getUser() { return { data: { user }, error: null }; },
          async getClaims() { return { data: { claims: { sub: user.id, email: user.email } }, error: null }; },
        } };
      },
    },
    "@/lib/admin-impersonation": {},
    "@/lib/storefront-types": { DEFAULT_TENANT_ID: "default" },
    "@/lib/tenant-modules": { parseTenantModules: () => [] },
    "@/lib/staff-permissions": staffPermissions,
  });
}

test("owner administration requires a verified email", async () => {
  const allowed = await adminContextFor().getTenantAdminContext({ allowIncompleteProfile: true });
  assert.equal(allowed.tenantId, "store-id");
  await assert.rejects(
    adminContextFor({ confirmed: false }).getTenantAdminContext({ allowIncompleteProfile: true }),
    /redirect:\/login/,
  );
});

test("staff permissions are enforced for each protected operation", async () => {
  const row = {
    id: "store-id", name: "Store", enabled_modules: '["ecommerce"]',
    business_type: "general", kyc_data: '{"full_name":"a","national_id":"b","address":"c","phone":"d"}',
    license_url: null, legal_agreed_at: "2026-01-01", permissions: '["catalog"]',
  };
  let assigned = true;
  const context = loadTypeScript("src/lib/admin-context.ts", {
    "server-only": {},
    "next/navigation": {
      redirect(url) { throw new Error(`redirect:${url}`); },
      notFound() { throw new Error("not found"); },
    },
    "@/lib/db": { db: {
      async execute({ sql }) {
        if (sql.includes("FROM tenant_staff")) return { rows: assigned ? [row] : [] };
        if (sql.includes("FROM tenants")) return { rows: [] };
        return { rows: [] };
      },
    } },
    "@/lib/supabase/server": {
      async createSupabaseServerClient() {
        return { auth: { async getUser() {
          return { data: { user: { id: "staff", email: "staff@example.com", email_confirmed_at: "2026-01-01" } }, error: null };
        } } };
      },
    },
    "@/lib/admin-impersonation": {},
    "@/lib/storefront-types": { DEFAULT_TENANT_ID: "default" },
    "@/lib/tenant-modules": {
      parseTenantModules: JSON.parse,
      hasTenantModule: (modules, module) => modules.includes(module),
    },
    "@/lib/staff-permissions": staffPermissions,
  });
  assert.equal((await context.requireTenantModule("ecommerce", "catalog")).role, "tenant_staff");
  await assert.rejects(context.requireTenantModule("ecommerce", "orders"), /not found/);
  await assert.rejects(context.getTenantAdminContext(), /not found/);
  await assert.rejects(context.getSuperAdminContext(), /not found/);
  assigned = false;
  await assert.rejects(context.getTenantAdminContext({ permission: "catalog" }), /redirect:\/login/);
});

test("staff invitations and revocation are scoped to the current tenant", async () => {
  const statements = [];
  const invitations = [];
  const { inviteStaff, revokeStaff } = loadTypeScript("src/app/admin/staff/actions.ts", {
    "next/cache": { revalidatePath() {} },
    "@/lib/admin-context": {
      SUPER_ADMIN_EMAIL: "master@example.com",
      async getTenantAdminContext() { return { tenantId: "tenant-1" }; },
    },
    "@/lib/db": { db: {
      async execute(statement) {
        statements.push(statement);
        if (statement.sql.startsWith("SELECT domain")) return { rows: [{ domain: "shop.example.com", owner_email: "owner@example.com" }] };
        if (statement.sql.startsWith("SELECT")) return { rows: [] };
        return { rowsAffected: 1 };
      },
    } },
    "@/lib/supabase": { async getSupabaseAdminClient() {
      return { auth: { admin: { async inviteUserByEmail(email, options) {
        invitations.push({ email, options });
        return { data: { user: { id: "staff-id" } }, error: null };
      } } } };
    } },
    "@/lib/staff-permissions": staffPermissions,
  });
  const form = new FormData();
  form.set("email", "staff@example.com");
  form.append("permissions", "catalog");
  assert.ok((await inviteStaff({}, form)).success);
  assert.equal(invitations[0].options.redirectTo, "https://shop.example.com/reset-password");
  assert.deepEqual(statements.at(-1).args, ["staff-id", "tenant-1", "staff@example.com", '["catalog"]']);
  const revoke = new FormData();
  revoke.set("user_id", "staff-id");
  assert.ok((await revokeStaff({}, revoke)).success);
  assert.deepEqual(statements.at(-1).args, ["staff-id", "tenant-1"]);
  const invalid = new FormData();
  invalid.set("email", "staff@example.com");
  invalid.append("permissions", "super_admin");
  assert.ok((await inviteStaff({}, invalid)).error);
  assert.equal(invitations.length, 1);
});

test("an authenticated visitor without a profile can still view public pages", async () => {
  const context = adminContextFor();
  assert.equal(await context.getOptionalAuthenticatedProfile(), null);
  await assert.rejects(context.getAuthenticatedProfile(), /not found/);
});

test("legacy palettes are preserved while saved colors remain exact", () => {
  const legacy = theme.parseThemeSettings("{}");
  assert.equal(theme.getEffectiveThemeSettings("minimal", legacy).background, "#ffffff");
  const saved = theme.parseThemeSettings(JSON.stringify({
    ...theme.DEFAULT_THEME_SETTINGS,
    useTemplatePalette: false,
  }));
  assert.equal(theme.getEffectiveThemeSettings("minimal", saved).background, "#0a0a0a");
  assert.throws(() => theme.parseThemeSettings('{"useTemplatePalette":"false"}'));
  for (const chartType of ["line", "bar", "area"]) {
    assert.equal(theme.parseThemeSettings(JSON.stringify({ chartType })).chartType, chartType);
  }
  assert.throws(() => theme.parseThemeSettings('{"chartType":"invalid"}'));
});

function setup({ failDatabase = false, existingAccount = false, ownerChanged = false } = {}) {
  const calls = { created: [], deleted: [], batches: [], authorized: 0 };
  const db = {
    async execute(statement) {
      if (statement.sql.startsWith("SELECT owner_email")) {
        return { rows: [{ owner_email: "owner@example.com" }] };
      }
      if (statement.sql.startsWith("INSERT INTO profiles")) {
        return { rowsAffected: ownerChanged ? 0 : 1 };
      }
      return { rows: [] };
    },
    async batch(statements, mode) {
      calls.batches.push({ statements, mode });
      if (failDatabase) throw new Error("database failure");
    },
  };
  const supabase = { auth: { admin: {
    async createUser(input) {
      calls.created.push(input);
      return existingAccount
        ? { data: { user: null }, error: { message: "already registered" } }
        : { data: { user: { id: "owner-id" } }, error: null };
    },
    async deleteUser(id) {
      calls.deleted.push(id);
      return { error: null };
    },
  } } };
  const actions = loadTypeScript("src/app/master-admin/actions.ts", {
    "next/cache": { revalidatePath() {} },
    "next/navigation": { redirect() {} },
    "@/lib/db": { db },
    "@/lib/admin-context": {
      SUPER_ADMIN_EMAIL: "master@example.com",
      async getSuperAdminContext() { calls.authorized++; },
    },
    "@/lib/supabase/server": {},
    "@/lib/supabase": { async getSupabaseAdminClient() { return supabase; } },
    "@/lib/admin-impersonation": {},
    "@/lib/theme-settings": theme,
    "@/lib/storefront-decorations": decorations,
    "@/lib/storefront-intro": intro,
    "@/lib/tenant-modules": { TENANT_MODULES: ["ecommerce", "booking", "gallery", "tourism", "corporate", "gold_features"] },
  });
  return { actions, calls };
}

function tenantForm(password = "strong password") {
  const form = new FormData();
  for (const [key, value] of Object.entries({
    name: "Test shop",
    owner_email: "owner@example.com",
    owner_password: password,
    template_id: "minimal",
    status: "active",
    theme_primary: "#d4af37",
    theme_background: "#0a0a0a",
    theme_text: "#ffffff",
    theme_accent: "#e2c16d",
    theme_card: "#151514",
    theme_bg_opacity: "45",
    chart_type: "bar",
  })) form.set(key, value);
  return form;
}

test("new store provisions an owner and writes tenant and profile together", async () => {
  const { actions, calls } = setup();
  const result = await actions.createTenant({}, tenantForm());
  assert.ok(result.success);
  assert.equal(calls.authorized, 1);
  assert.equal(calls.created[0].email, "owner@example.com");
  assert.equal(calls.created[0].password, "strong password");
  assert.equal(calls.batches[0].mode, "write");
  assert.match(calls.batches[0].statements[1].sql, /INSERT INTO profiles/);
  assert.equal(JSON.parse(calls.batches[0].statements[0].args[11]).useTemplatePalette, false);
  assert.equal(JSON.parse(calls.batches[0].statements[0].args[11]).chartType, "bar");
  assert.deepEqual(calls.deleted, []);
});

test("master panel hostname cannot be assigned to a storefront", async () => {
  const { actions, calls } = setup();
  const form = tenantForm();
  form.set("domain", "PANEL.SKTEAM.IR");
  assert.ok((await actions.createTenant({}, form)).error);
  assert.equal(calls.created.length, 0);
});

test("failed tenant write deletes the newly created owner", async () => {
  const { actions, calls } = setup({ failDatabase: true });
  await assert.rejects(actions.createTenant({}, tenantForm()), /database failure/);
  assert.deepEqual(calls.deleted, ["owner-id"]);
});

test("existing accounts and invalid passwords are not overwritten", async () => {
  const { actions, calls } = setup({ existingAccount: true });
  assert.ok((await actions.createTenant({}, tenantForm("short"))).error);
  assert.equal(calls.created.length, 0);
  assert.ok((await actions.createTenant({}, tenantForm())).error);
  assert.equal(calls.batches.length, 0);
  assert.equal(calls.deleted.length, 0);
});

test("changed owner is detected before creating an existing store profile", async () => {
  const { actions, calls } = setup({ ownerChanged: true });
  const form = new FormData();
  form.set("id", "shop-id");
  form.set("owner_password", "strong password");
  await assert.rejects(actions.createExistingTenantOwner({}, form));
  assert.deepEqual(calls.deleted, ["owner-id"]);
});

test("decorations are validated and saved per storefront", async () => {
  const { actions, calls } = setup();
  const form = tenantForm();
  form.set("decoration_industry", "automotive");
  form.set("decoration_variant", "10");
  assert.ok((await actions.createTenant({}, form)).success);
  const saved = JSON.parse(calls.batches[0].statements[0].args[11]);
  assert.deepEqual(saved.decoration, { industry: "automotive", variant: 10 });
  assert.deepEqual(theme.parseThemeSettings(JSON.stringify(saved)).decoration, saved.decoration);
  assert.throws(() => theme.parseThemeSettings('{"decoration":{"industry":"automotive","variant":11}}'));
  const invalid = tenantForm();
  invalid.set("decoration_industry", "unknown");
  invalid.set("decoration_variant", "1");
  assert.ok((await actions.createTenant({}, invalid)).error);
});

test("cinematic entry settings persist independently for each storefront", async () => {
  const { actions, calls } = setup();
  const form = tenantForm();
  form.set("intro_enabled", "on");
  form.set("intro_industry", "automotive");
  form.set("intro_style", "orbit-flip");
  form.set("intro_duration", "7");
  form.set("intro_sound", "on");
  assert.ok((await actions.createTenant({}, form)).success);
  const saved = JSON.parse(calls.batches[0].statements[0].args[11]);
  assert.deepEqual(theme.parseThemeSettings(JSON.stringify(saved)).intro, {
    enabled: true, industry: "automotive", style: "orbit-flip", duration: 7, sound: true,
  });
  assert.equal(theme.parseThemeSettings("{}").intro.enabled, false);
  assert.throws(() => theme.parseThemeSettings('{"intro":{"enabled":true,"industry":"general","style":"halo","duration":9,"sound":false}}'));
  const invalid = tenantForm();
  invalid.set("intro_duration", "9");
  assert.ok((await actions.createTenant({}, invalid)).error);
});

test("fifty distinct cinematic scenes and entrance combinations are selectable", () => {
  const styles = intro.INTRO_STYLES;
  assert.ok(styles.length >= 50);
  assert.equal(new Set(styles.map((style) => style.id)).size, styles.length);
  const css = fs.readFileSync("src/app/globals.css", "utf8");
  for (const scene of intro.INTRO_SCENES) {
    assert.ok(css.includes(`.intro-scene-${scene.id} `), `missing scene ${scene.id}`);
  }
  for (const motion of intro.INTRO_MOTIONS.filter((item) => item.id !== "zoom")) {
    assert.ok(css.includes(`.intro-motion-${motion.id} `), `missing motion ${motion.id}`);
  }
  for (const style of styles) {
    assert.equal(intro.parseIntro({ enabled: true, industry: "medical", style: style.id, duration: 4, sound: false }).style, style.id);
  }
  assert.equal(intro.parseIntro({ enabled: true, industry: "general", style: "orbit", duration: 4, sound: false }).style, "orbit-zoom");
});

test("each decoration group renders ten distinct layouts", () => {
  const { default: Decoration, Motif } = loadTypeScript("src/app/(storefront)/storefront-decoration.tsx");
  for (const industry of decorations.DECORATION_INDUSTRIES) {
    const renders = new Set();
    const motifs = new Set();
    for (let motif = 0; motif < 8; motif++) {
      motifs.add(renderToStaticMarkup(React.createElement("svg", null,
        React.createElement(Motif, { industry: industry.id, motif }))));
    }
    assert.equal(motifs.size, 8, industry.id);
    for (let variant = 1; variant <= 10; variant++) {
      const markup = renderToStaticMarkup(React.createElement(Decoration, { decoration: { industry: industry.id, variant } }));
      assert.match(markup, /<svg/);
      assert.match(markup, /decoration-motion/);
      renders.add(markup);
    }
    assert.equal(renders.size, 10, industry.id);
  }
});

test("store domain lookup selects only the matching tenant and rejects duplicates", async () => {
  let rows = [{ id: "car-shop" }];
  const { getStoreSlugByDomain } = loadTypeScript("src/lib/storefront-data.ts", {
    "server-only": {},
    "@/lib/db": { async getDbClient() { return { async execute(query) {
      assert.equal(query.args[0], "originalcar.skteam.ir");
      return { rows };
    } }; } },
    "@/lib/storefront-types": { DEFAULT_TENANT_ID: "team-gold-system", DEFAULT_STORE_SLUG: "skteam" },
    "@/lib/theme-settings": theme,
    "@/lib/admin-context": {},
    "@/lib/tenant-modules": {},
  });
  assert.equal(await getStoreSlugByDomain("SKTEAM.IR"), null);
  assert.equal(await getStoreSlugByDomain("PANEL.SKTEAM.IR"), null);
  assert.equal(await getStoreSlugByDomain("OriginalCar.SKTeam.ir"), "car-shop");
  rows = [{ id: "team-gold-system" }];
  assert.equal(await getStoreSlugByDomain("originalcar.skteam.ir"), "skteam");
  rows = [{ id: "first" }, { id: "second" }];
  await assert.rejects(getStoreSlugByDomain("originalcar.skteam.ir"));
});

test("www storefront aliases use the apex only when not explicitly assigned", async () => {
  const domains = new Map([
    ["shop.example.com", [{ id: "shop" }]],
    ["www.other.example.com", [{ id: "www-shop" }]],
    ["other.example.com", [{ id: "other-shop" }]],
    ["duplicate.example.com", [{ id: "first" }, { id: "second" }]],
  ]);
  const { getStoreSlugByDomain } = loadTypeScript("src/lib/storefront-data.ts", {
    "server-only": {},
    "@/lib/db": { async getDbClient() { return { async execute(query) {
      return { rows: domains.get(query.args[0]) ?? [] };
    } }; } },
    "@/lib/storefront-types": { DEFAULT_TENANT_ID: "team-gold-system", DEFAULT_STORE_SLUG: "skteam" },
    "@/lib/theme-settings": theme,
    "@/lib/admin-context": {},
    "@/lib/tenant-modules": {},
  });
  assert.equal(await getStoreSlugByDomain("www.shop.example.com"), "shop");
  assert.equal(await getStoreSlugByDomain("www.other.example.com"), "www-shop");
  assert.equal(await getStoreSlugByDomain("www.unknown.example.com"), null);
  await assert.rejects(getStoreSlugByDomain("www.duplicate.example.com"));
});

test("remember preference preserves persistent cookies only when selected", () => {
  const options = { path: "/", maxAge: 1000, expires: new Date(0), sameSite: "lax" };
  assert.deepEqual(sessionCookie.sessionCookieOptions(options, "session"), { path: "/", sameSite: "lax" });
  assert.deepEqual(sessionCookie.sessionCookieOptions(options, "persistent"), options);
  assert.equal(sessionCookie.sessionCookieOptions({ maxAge: 0 }, "session").maxAge, 0);
});

test("checkout depends on the ecommerce module, not the corporate template", async () => {
  let modules = '["ecommerce","corporate"]';
  const { continueToCheckout } = loadTypeScript("src/app/(storefront)/checkout/actions.ts", {
    "next/navigation": { redirect(path) { throw new Error(`redirect:${path}`); } },
    "@/lib/db": { db: { async execute() { return { rows: [{ enabled_modules: modules, template_id: "corporate" }] }; } } },
    "@/lib/admin-context": { async getOptionalCustomerContext() { return { tenantId: "shop" }; } },
    "@/lib/tenant-modules": { parseTenantModules: JSON.parse },
    "@/lib/request-store": { async getRequestStoreSlug() { return null; } },
    "@/lib/storefront-types": { DEFAULT_TENANT_ID: "default", DEFAULT_STORE_SLUG: "skteam" },
  });
  await assert.rejects(continueToCheckout(), /redirect:\/checkout/);
  modules = '["corporate"]';
  await assert.rejects(continueToCheckout(), /redirect:\/shop/);
});

test("commerce migration preserves legacy tables and refuses to discard existing orders", async () => {
  const db = createClient({ url: "file::memory:" });
  try {
    await db.execute("CREATE TABLE orders (id TEXT PRIMARY KEY)");
    await db.execute("INSERT INTO orders VALUES ('legacy-order')");
    await assert.rejects(migrateTenantCommerce(db), /Legacy orders contains data/);
    const absent = await db.execute("SELECT name FROM sqlite_master WHERE name = 'tenant_orders'");
    assert.equal(absent.rows.length, 0);
    await db.execute("DELETE FROM orders WHERE id = 'legacy-order'");
    await migrateTenantCommerce(db);
    await migrateTenantCommerce(db);
    const tables = await db.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('orders', 'tenant_orders', 'tenant_order_items', 'tenant_cart_items', 'tenant_custom_orders')");
    assert.equal(tables.rows.length, 5);
  } finally { db.close(); }
});

test("checkout stores tenant-scoped orders using database prices", async () => {
  const db = createClient({ url: "file::memory:" });
  try {
    await db.execute("CREATE TABLE tenants (id TEXT PRIMARY KEY, name TEXT, status TEXT, enabled_modules TEXT)");
    await db.execute("CREATE TABLE profiles (id TEXT PRIMARY KEY)");
    await db.execute("CREATE TABLE products (id TEXT PRIMARY KEY, tenant_id TEXT, name TEXT, price REAL, weight REAL, is_visible INTEGER)");
    await db.execute("INSERT INTO tenants VALUES ('shop', 'Shop', 'active', '[\"ecommerce\"]')");
    await db.execute("INSERT INTO profiles VALUES ('customer')");
    await db.execute("INSERT INTO products VALUES ('product', 'shop', 'Product', 125, 1, 1)");
    await migrateTenantCommerce(db);
    let customer = { userId: "customer", tenantId: "shop" };
    const { createMockOrder } = loadTypeScript("src/app/(storefront)/checkout/actions.ts", {
      "next/navigation": { redirect(path) { throw new Error(`redirect:${path}`); } },
      "@/lib/db": { db },
      "@/lib/admin-context": { async getOptionalCustomerContext() { return customer; } },
      "@/lib/tenant-modules": { parseTenantModules: JSON.parse },
      "@/lib/request-store": { async getRequestStoreSlug() { return "shop"; } },
      "@/lib/storefront-types": { DEFAULT_TENANT_ID: "default", DEFAULT_STORE_SLUG: "skteam" },
    });
    const form = new FormData();
    for (const [key, value] of Object.entries({
      customer_name: "Customer", customer_phone: "09123456789", shipping_city: "City",
      shipping_address: "Address", items: JSON.stringify([{ productId: "product", quantity: 2, price: 1 }]),
    })) form.set(key, value);
    const result = await createMockOrder({}, form);
    assert.ok(result.orderNumber);
    assert.equal(result.homeHref, "/");
    const order = await db.execute("SELECT tenant_id, customer_id, total FROM tenant_orders");
    const item = await db.execute("SELECT tenant_id, quantity, unit_price FROM tenant_order_items");
    assert.deepEqual({ ...order.rows[0] }, { tenant_id: "shop", customer_id: "customer", total: 250 });
    assert.deepEqual({ ...item.rows[0] }, { tenant_id: "shop", quantity: 2, unit_price: 125 });
    customer = { userId: "customer", tenantId: "another-shop" };
    assert.ok((await createMockOrder({}, form)).error);
    assert.equal(Number((await db.execute("SELECT COUNT(*) AS count FROM tenant_orders")).rows[0].count), 1);
  } finally { db.close(); }
});

test("non-gold products can be saved without weight while gold products still require it", async () => {
  const db = createClient({ url: "file::memory:" });
  try {
    await db.execute(`CREATE TABLE products (
      id TEXT PRIMARY KEY, tenant_id TEXT, name TEXT, price REAL, weight REAL,
      description TEXT, image_url TEXT, images TEXT, custom_fields TEXT,
      category_id TEXT, is_visible INTEGER, condition TEXT, labor_percentage REAL, specifications TEXT
    )`);
    let enabledModules = ["ecommerce"];
    const { saveProduct } = loadTypeScript("src/app/admin/products/actions.ts", {
      "next/cache": { revalidatePath() {} },
      "@/lib/db": { db },
      "@/lib/admin-context": { async requireTenantModule() {
        return { tenantId: "shop", tenantName: "Shop", enabledModules };
      } },
      "@/lib/supabase": {},
    });
    const form = new FormData();
    for (const [key, value] of Object.entries({ name: "Part", price: "100", condition: "new", labor_percentage: "0" })) form.set(key, value);
    assert.ok((await saveProduct({}, form)).success);
    assert.equal(Number((await db.execute("SELECT weight FROM products")).rows[0].weight), 0);
    enabledModules = ["ecommerce", "gold_features"];
    assert.ok((await saveProduct({}, form)).error);
    assert.equal(Number((await db.execute("SELECT COUNT(*) AS count FROM products")).rows[0].count), 1);
  } finally { db.close(); }
});

test("price history returns latest observed value in each bucket and rejects invalid ranges", async () => {
  const start = Math.floor(Date.now() / 3600000) * 3600 - 7200;
  const { GET } = loadTypeScript("src/app/api/gold-history/route.ts", {
    "@/lib/db": { async getDbClient() { return { async execute() {
      return { rows: [
        { observed_at: start + 10, price: 100 },
        { observed_at: start + 20, price: 110 },
        { observed_at: start + 3610, price: 120 },
      ] };
    } }; } },
  });
  const response = await GET(new Request("https://example.com/api/gold-history?range=daily"));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).samples.map((sample) => sample.price), [110, 120]);
  assert.equal((await GET(new Request("https://example.com/api/gold-history?range=unknown"))).status, 400);
});

test("footer preserves the design-team link and uses the domain homepage", async () => {
  const { default: Footer } = loadTypeScript("src/app/(storefront)/storefront-footer.tsx", {
    "next/link": { __esModule: true, default: ({ children, ...props }) => React.createElement("a", props, children) },
    "@/lib/platform-settings": { async getPlatformBranding() { return { name: "SK Team", url: "https://skteam.ir" }; } },
    "@/lib/map-navigation": mapNavigation,
    "./social-icon": socialIcon,
  });
  const store = {
    slug: "skteam", name: "Shop", socialLinks: {}, instagramUrl: null,
    telegramUrl: null, whatsappUrl: null, locationUrl: null, addressText: null,
    phoneNumbers: [], enabledModules: [], footerText: "", description: "",
  };
  const html = renderToStaticMarkup(await Footer({ store, homeHref: "/" }));
  assert.match(html, /href="\/"/);
  assert.match(html, /href="https:\/\/skteam.ir\/"/);
  assert.match(html, /طراحی شده توسط SK Team/);
  assert.match(html, /href="\/contact"/);
  assert.doesNotMatch(html, /href="\/skteam\/contact"/);
});

test("map navigation prefers valid coordinates and never searches a raw map URL", () => {
  for (const url of [
    "https://maps.google.com/?q=35.7,51.4",
    "https://www.google.com/maps/place/example/@35.7,51.4,17z",
    "https://www.google.com/maps/place/example/data=!3d35.7!4d51.4",
  ]) {
    const navigation = mapNavigation.getMapNavigation(url, "Tehran");
    assert.match(navigation.waze, /ll=35.7%2C51.4&navigate=yes/);
    assert.match(navigation.neshan, /nshn\.ir\/\?lat=35\.7&lng=51\.4/);
    assert.match(navigation.balad, /latitude=35\.7&longitude=51\.4/);
  }
  assert.match(mapNavigation.getMapNavigation("https://maps.app.goo.gl/example", "Tehran").waze, /q=Tehran/);
  assert.equal(mapNavigation.getMapNavigation("https://maps.app.goo.gl/example", null), null);
  assert.equal(mapNavigation.getMapNavigation("https://maps.google.com/?q=91,181", null), null);
});

test("contact displays accessible social icons and coordinates for navigation", async () => {
  const { default: Contact } = loadTypeScript("src/app/(storefront)/contact/contact-content.tsx", {
    "next/link": { __esModule: true, default: ({ children, ...props }) => React.createElement("a", props, children) },
    "@/lib/request-store": { async getRequestStoreSlug() { return "shop"; } },
    "@/lib/map-navigation": mapNavigation,
    "../social-icon": socialIcon,
  });
  const html = renderToStaticMarkup(await Contact({ store: {
    slug: "shop", name: "Shop", instagramUrl: "https://instagram.com/shop",
    telegramUrl: null, whatsappUrl: null, phoneNumbers: [], addressText: "",
    locationUrl: "https://maps.google.com/?q=35.7,51.4",
  } }));
  assert.match(html, /aria-label="اینستاگرام"/);
  assert.match(html, /<svg/);
  assert.match(html, /ll=35.7%2C51.4/);
});

test("category menu exposes nested categories on mobile and desktop", () => {
  const { default: Header } = loadTypeScript("src/app/(storefront)/storefront-header.tsx", {
    "next/link": { __esModule: true, default: ({ children, ...props }) => React.createElement("a", props, children) },
    "next/image": { __esModule: true, default: () => null },
    "./storefront-provider": { useCart: () => ({ itemCount: 0 }) },
    "./live-price-widget": { __esModule: true, default: () => null },
    "@/lib/category-filters": loadTypeScript("src/lib/category-filters.ts"),
  });
  const html = renderToStaticMarkup(React.createElement(Header, {
    homeHref: "/",
    store: { name: "Shop", slug: "shop", enabledModules: ["ecommerce"], templateId: "minimal" },
    categories: [
      { id: "parent", name: "قطعات", slug: "parts", parentId: null },
      { id: "child", name: "موتور", slug: "engine", parentId: "parent" },
    ],
  }));
  assert.match(html, /<summary[^>]*>دسته‌بندی‌ها<\/summary>/);
  assert.match(html, /<summary[^>]*>قطعات<\/summary>/);
  assert.match(html, /href="\/\?category=parent#products"/);
  assert.match(html, /href="\/\?category=child#products"/);
  assert.match(html, /href="\/contact"/);
  assert.doesNotMatch(html, /relative hidden sm:block/);
});

test("category filters distinguish identically named categories by ID", () => {
  const { default: Catalog } = loadTypeScript("src/app/(storefront)/product-catalog.tsx", {
    "next/link": { __esModule: true, default: ({ children, ...props }) => React.createElement("a", props, children) },
    "next/image": { __esModule: true, default: () => null },
    "next/navigation": {
      usePathname: () => "/", useSearchParams: () => new URLSearchParams("category=first"), useRouter: () => ({}),
    },
    "@/lib/category-filters": loadTypeScript("src/lib/category-filters.ts"),
    "./storefront-provider": { useCart: () => ({ addItem() {} }) },
    "./wishlist-button": { __esModule: true, default: () => null },
  });
  const categories = [
    { id: "first", name: "مخزن", slug: "مخزن", parentId: null },
    { id: "second", name: "مخزن", slug: "مخزن", parentId: null },
  ];
  const product = (id, name, categoryId) => ({
    id, name, categoryId, categoryName: "مخزن", price: 10, weight: null, imageUrl: null,
  });
  const html = renderToStaticMarkup(React.createElement(Catalog, {
    homeHref: "/", store: { id: "store", slug: "store", enabledModules: ["ecommerce"] },
    categories, products: [product("a", "First product", "first"), product("b", "Second product", "second")],
  }));
  assert.match(html, /First product/);
  assert.doesNotMatch(html, /Second product/);
});

test("root product route resolves the mapped store", async () => {
  let slug = "parts";
  const seen = [];
  const route = loadTypeScript("src/app/(storefront)/products/[productId]/page.tsx", {
    "@/lib/request-store": { async getRequestStoreSlug() { return slug; } },
    "@/lib/storefront-types": { DEFAULT_TENANT_ID: "default" },
    "../../[tenant_slug]/products/[productId]/page": {
      __esModule: true,
      default: () => null,
      async generateMetadata({ params }) { seen.push(await params); return {}; },
    },
  });
  await route.generateMetadata({ params: Promise.resolve({ productId: "product-1" }) });
  slug = null;
  await route.generateMetadata({ params: Promise.resolve({ productId: "product-2" }) });
  assert.deepEqual(seen, [
    { tenant_slug: "parts", productId: "product-1" },
    { tenant_slug: "default", productId: "product-2" },
  ]);
});

test("product and cart links use mapped domains and omit absent weights", () => {
  const Link = ({ children, ...props }) => React.createElement("a", props, children);
  const item = {
    productId: "product-1", tenantId: "store-id", tenantSlug: "parts",
    name: "Part", price: 10, weight: null, imageUrl: null, quantity: 1,
  };
  const cart = {
    items: [item], itemCount: 1, totalPrice: 10, totalWeight: 0,
    addItem() {}, removeItem() {}, setQuantity() {}, clearCart() {},
  };
  const common = {
    "next/link": { __esModule: true, default: Link },
    "next/image": { __esModule: true, default: () => null },
    "./storefront-provider": { useCart: () => cart },
    "../storefront-provider": { useCart: () => cart },
  };
  const { default: Catalog } = loadTypeScript("src/app/(storefront)/product-catalog.tsx", {
    ...common,
    "next/navigation": {
      usePathname: () => "/", useSearchParams: () => new URLSearchParams(), useRouter: () => ({}),
    },
    "@/lib/category-filters": loadTypeScript("src/lib/category-filters.ts"),
    "./wishlist-button": { __esModule: true, default: () => null },
  });
  const catalogHtml = renderToStaticMarkup(React.createElement(Catalog, {
    homeHref: "/", store: { id: "store-id", slug: "parts", enabledModules: ["ecommerce"] },
    categories: [], products: [{ id: "product-1", name: "Part", categoryId: null, categoryName: null, price: 10, weight: null, imageUrl: null }],
  }));
  assert.match(catalogHtml, /href="\/products\/product-1"/);

  const { default: Cart } = loadTypeScript("src/app/(storefront)/cart/cart-content.tsx", {
    ...common,
    "@/lib/storefront-types": { DEFAULT_STORE_SLUG: "skteam" },
    "../checkout/actions": { continueToCheckout() {} },
  });
  const cartHtml = renderToStaticMarkup(React.createElement(Cart, { domainSlug: "parts" }));
  assert.match(cartHtml, /href="\/products\/product-1"/);
  assert.doesNotMatch(cartHtml, /وزن کل/);
  const otherHostHtml = renderToStaticMarkup(React.createElement(Cart, { domainSlug: "other" }));
  assert.match(otherHostHtml, /href="\/parts\/products\/product-1"/);
});

test("product login and registration retain the mapped store", async () => {
  const Link = ({ children, ...props }) => React.createElement("a", props, children);
  const { default: Login } = loadTypeScript("src/app/login/page.tsx", {
    "next/link": { __esModule: true, default: Link },
    "next/navigation": { redirect(path) { throw new Error(`unexpected redirect:${path}`); } },
    "@/lib/request-store": { async getRequestStoreSlug() { return "parts"; } },
    "@/lib/supabase/server": {
      async createSupabaseServerClient() {
        return { auth: { async getClaims() { return { error: { name: "AuthSessionMissingError" } }; } } };
      },
    },
    "./login-form": { __esModule: true, default: () => null },
  });
  const stream = await renderToReadableStream(React.createElement(Login, {
    searchParams: Promise.resolve({ next: "/products/product-1" }),
  }));
  const loginHtml = await new Response(stream).text();
  assert.match(loginHtml, /\/register\?tenant=parts/);
  assert.doesNotMatch(loginHtml, /tenant=products/);

  const { default: Register } = loadTypeScript("src/app/register/page.tsx", {
    "next/link": { __esModule: true, default: Link },
    "@/lib/request-store": { async getRequestStoreSlug() { return "parts"; } },
    "@/lib/storefront-data": { async getStoreBySlug() { return { slug: "parts", name: "Parts Store" }; } },
    "@/lib/storefront-types": { DEFAULT_STORE_SLUG: "skteam" },
    "./register-form": { __esModule: true, default: ({ homeHref, tenantSlug }) =>
      React.createElement("div", { "data-home": homeHref, "data-tenant": tenantSlug }) },
  });
  const registerHtml = renderToStaticMarkup(await Register({ searchParams: Promise.resolve({}) }));
  assert.match(registerHtml, /href="\/"[^>]*>Parts Store/);
  assert.match(registerHtml, /data-home="\/" data-tenant="parts"/);
  assert.doesNotMatch(registerHtml, /گالری طلای امیر/);
});

test("trial subscription is not shown on the public storefront", async () => {
  const { default: Frame } = loadTypeScript("src/app/(storefront)/storefront-frame.tsx", {
    "@/lib/storefront-data": { async getStorefrontBanner() { return ""; } },
    "@/lib/theme-settings": theme,
    "@/lib/request-store": { async getRequestStoreSlug() { return "skteam"; } },
    "./storefront-header": { __esModule: true, default: ({ homeHref }) => React.createElement("a", { href: homeHref }, "home") },
    "./storefront-footer": { __esModule: true, default: () => null },
    "./market-price-context": { MarketPriceProvider: ({ children }) => children },
    "./storefront-decoration": { __esModule: true, default: () => null },
    "./storefront-intro": { __esModule: true, default: () => null },
  });
  const store = {
    slug: "skteam", templateId: "luxury", status: "trial",
    themeSettings: theme.DEFAULT_THEME_SETTINGS, customFontUrl: null,
  };
  const html = renderToStaticMarkup(await Frame({ store, children: "shop" }));
  assert.match(html, /href="\/"/);
  assert.doesNotMatch(html, /آزمایشی|اشتراک|اجاره/);
});

test("a mapped storefront renders at the domain root without a slug redirect", async () => {
  const { default: Home } = loadTypeScript("src/app/page.tsx", {
    "next/headers": { async headers() { return new Headers({ host: "shop.example.com" }); } },
    "next/navigation": { redirect() { throw new Error("unexpected redirect"); } },
    "@/lib/admin-context": { async getOptionalAuthenticatedProfile() { throw new Error("unexpected auth lookup"); } },
    "@/lib/request-store": { async getRequestStoreSlug() { return "skteam"; } },
    "@/lib/storefront-data": {
      async getStoreBySlug() { return { id: "shop" }; },
      async getStorefrontCategories() { return []; },
    },
    "@/lib/storefront-types": { DEFAULT_STORE_SLUG: "skteam" },
    "@/lib/storefront-seo": seo,
    "./(storefront)/storefront-provider": { StorefrontProvider: ({ children }) => children },
    "./(storefront)/storefront-frame": { __esModule: true, default: ({ children }) => React.createElement("main", null, children) },
    "./(storefront)/[tenant_slug]/page": { __esModule: true, default: () => React.createElement("p", null, "storefront") },
  });
  const stream = await renderToReadableStream(React.createElement(Home));
  const html = await new Response(stream).text();
  assert.match(html, /storefront/);
});

test("the master panel hostname redirects its homepage to master login", async () => {
  let destination;
  const { default: Home } = loadTypeScript("src/app/page.tsx", {
    "next/headers": { async headers() { return new Headers({ host: "panel.skteam.ir" }); } },
    "next/navigation": { redirect(path) { destination = path; throw new Error("redirect"); } },
    "@/lib/admin-context": {},
    "@/lib/request-store": { async getRequestStoreSlug() { throw new Error("unexpected storefront lookup"); } },
    "@/lib/storefront-data": {},
    "@/lib/storefront-types": { DEFAULT_STORE_SLUG: "skteam" },
    "@/lib/storefront-seo": seo,
    "./(storefront)/storefront-provider": {},
    "./(storefront)/storefront-frame": {},
    "./(storefront)/[tenant_slug]/page": {},
  });
  const stream = await renderToReadableStream(React.createElement(Home), { onError() {} });
  await new Response(stream).text();
  assert.equal(destination, "/master-login");
});

test("store metadata uses the registered domain and does not index suspended or unconfigured stores", () => {
  const store = {
    name: "فروشگاه قطعات", slug: "parts", domain: " Parts.Example.com ", status: "active",
    description: "قطعات خودرو", showcaseDescription: null, businessType: "خودرو", logoUrl: null,
  };
  const home = seo.storefrontMetadata(store);
  assert.equal(home.title, "فروشگاه قطعات");
  assert.equal(home.description, "قطعات خودرو");
  assert.equal(home.alternates.canonical, "https://parts.example.com/");
  assert.equal(home.robots.index, true);
  assert.equal(seo.storefrontMetadata({ ...store, description: "", businessType: "auto_parts" }).description, "فروشگاه قطعات");
  const product = seo.storefrontMetadata(store, { title: "پیستون", path: "/parts/products/1" });
  assert.equal(product.title, "پیستون | فروشگاه قطعات");
  assert.equal(product.alternates.canonical, "https://parts.example.com/parts/products/1");
  assert.equal(seo.storefrontMetadata({ ...store, status: "suspended" }).robots.index, false);
  for (const domain of [null, "skteam.ir", "panel.skteam.ir", "shop.example.com/evil", "localhost"]) {
    const metadata = seo.storefrontMetadata({ ...store, domain });
    assert.equal(metadata.robots.index, false);
    assert.equal(metadata.alternates, undefined);
  }
  assert.doesNotMatch(seo.serializeStructuredData({ name: "</script><script>" }), /</);
});

test("sitemaps and robots are isolated per mapped domain and omit hidden products", async () => {
  let slug = "parts";
  const stores = {
    parts: { id: "parts", slug: "parts", domain: "parts.example.com", status: "active", enabledModules: ["ecommerce"] },
    gold: { id: "gold", slug: "skteam", domain: "gold.example.com", status: "suspended", enabledModules: ["ecommerce"] },
  };
  const mocks = {
    "@/lib/request-store": { async getRequestStoreSlug() { return slug; } },
    "@/lib/storefront-data": {
      async getStoreBySlug(value) { return stores[value] ?? null; },
      async getStorefrontCatalog(id) {
        assert.equal(id, "parts");
        return { products: [{ id: "visible product" }] };
      },
    },
    "@/lib/storefront-seo": seo,
  };
  const { default: sitemap } = loadTypeScript("src/app/sitemap.ts", mocks);
  const { default: robots } = loadTypeScript("src/app/robots.ts", mocks);
  assert.deepEqual((await sitemap()).map((entry) => entry.url), [
    "https://parts.example.com/", "https://parts.example.com/contact",
    "https://parts.example.com/products/visible%20product",
  ]);
  assert.equal((await robots()).sitemap, "https://parts.example.com/sitemap.xml");
  slug = "gold";
  assert.deepEqual(await sitemap(), []);
  assert.equal((await robots()).rules.allow, "/");
  assert.equal((await robots()).sitemap, undefined);
  slug = null;
  assert.deepEqual(await sitemap(), []);
  assert.equal((await robots()).rules.disallow, "/");
});

test("live price records real toman samples without inventing history", async () => {
  const originalFetch = globalThis.fetch;
  const batches = [];
  globalThis.fetch = async (url) => {
    if (url.includes("gold-api.com")) {
      return Response.json({ price: 2000 });
    }
    const price = url.includes("geram18") ? "43,000,000" : "600,000";
    return new Response(`<span id="l-price">${price}</span>`);
  };
  try {
    const { GET } = loadTypeScript("src/app/api/tgju/route.ts", {
      "@/lib/db": { async getDbClient() { return { async batch(statements, mode) {
        batches.push({ statements, mode });
      } }; } },
    });

    const response = await GET();
    assert.equal(response.status, 200);
    assert.equal((await response.json()).eighteenKPrice, 4300000);
    assert.equal(batches[0].mode, "write");
    assert.equal(batches[0].statements[0].args[2], 4300000);
    assert.match(batches[0].statements[1].sql, /DELETE FROM gold_price_history/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("price samples round-trip through a real in-memory LibSQL database", async () => {
  const db = createClient({ url: "file::memory:" });
  const originalFetch = globalThis.fetch;
  try {
    await db.execute(`CREATE TABLE gold_price_history (
      bucket INTEGER PRIMARY KEY,
      observed_at INTEGER NOT NULL,
      price REAL NOT NULL CHECK (price > 0)
    )`);
    globalThis.fetch = async (url) => {
      if (url.includes("gold-api.com")) return Response.json({ price: 2000 });
      return new Response(`<span id="l-price">${url.includes("geram18") ? "43,000,000" : "600,000"}</span>`);
    };
    const mocks = { "@/lib/db": { async getDbClient() { return db; } } };
    const live = loadTypeScript("src/app/api/tgju/route.ts", mocks);
    const history = loadTypeScript("src/app/api/gold-history/route.ts", mocks);
    const firstBucket = Math.floor(Date.now() / 300000);
    assert.equal((await live.GET()).status, 200);
    assert.equal((await live.GET()).status, 200);
    const lastBucket = Math.floor(Date.now() / 300000);
    const response = await history.GET(new Request("https://example.com/api/gold-history?range=daily"));
    const samples = (await response.json()).samples;
    assert.ok(samples.length >= 1 && samples.length <= 2);
    assert.ok(samples.every((sample) => sample.price === 4300000));
    if (firstBucket === lastBucket) {
      const count = await db.execute("SELECT COUNT(*) AS count FROM gold_price_history");
      assert.equal(Number(count.rows[0].count), 1);
    }
  } finally {
    globalThis.fetch = originalFetch;
    db.close();
  }
});

