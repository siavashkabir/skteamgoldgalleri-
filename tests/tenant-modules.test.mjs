import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canUseTenantModule,
  enabledMasterTabs,
  parseTenantModules,
} from "../src/lib/tenant-modules.ts";

test("new storefront modules control owner navigation and master settings tabs", () => {
  const modules = parseTenantModules('["reels","articles","ecommerce"]');

  assert.equal(canUseTenantModule("tenant_admin", modules, "reels"), true);
  assert.equal(canUseTenantModule("tenant_admin", modules, "ai"), false);
  assert.equal(canUseTenantModule("tenant_admin", modules, "articles"), true);
  assert.equal(enabledMasterTabs(modules).includes("ai"), false);
  assert.equal(
    enabledMasterTabs([...modules, "ai"]).includes("ai"),
    true,
  );
});

test("super admin remains able to configure every tenant", () => {
  assert.equal(canUseTenantModule("super_admin", [], "ai"), true);
  assert.equal(canUseTenantModule("super_admin", [], "ecommerce"), true);
});

test("tourism inherits booking access without exposing unrelated modules", () => {
  const modules = parseTenantModules('["tourism"]');
  assert.equal(canUseTenantModule("tenant_admin", modules, "booking"), true);
  assert.equal(canUseTenantModule("tenant_admin", modules, "ecommerce"), false);
});
