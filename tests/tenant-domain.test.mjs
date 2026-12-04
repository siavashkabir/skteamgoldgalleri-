import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getTenantSiteUrl,
  isValidTenantDomain,
  normalizeTenantHost,
} from "../src/lib/tenant-domain.ts";
import { createTenantDomainCache } from "../src/lib/tenant-domain-cache.ts";
import { tenantHref, tenantAbsoluteHref } from "../src/lib/tenant-href.ts";

test("normalizes custom domains before tenant lookup", () => {
  assert.equal(normalizeTenantHost("https://WWW.AmirGoldGLR.ir/"), "amirgoldglr.ir");
  assert.equal(normalizeTenantHost("amirgoldglr.ir:443"), "amirgoldglr.ir");
});

test("accepts host names and rejects URL paths and platform-internal values", () => {
  assert.equal(isValidTenantDomain("amirgoldglr.ir"), true);
  assert.equal(isValidTenantDomain("https://amirgoldglr.ir"), true);
  assert.equal(isValidTenantDomain("team-gold-system"), false);
  assert.equal(isValidTenantDomain("amirgoldglr..ir"), false);
});

test("builds storefront URLs only for configured custom domains", () => {
  const defaults = {
    defaultTenantId: "team-gold-system",
    defaultStoreSlug: "default",
  };
  assert.equal(
    getTenantSiteUrl({
      id: "new-store-id",
      domain: "HTTPS://WWW.New-Shop.Example/",
      ...defaults,
    }),
    "https://new-shop.example",
  );
  assert.equal(
    getTenantSiteUrl({
      id: "new-store-id",
      domain: null,
      ...defaults,
    }),
    "/new-store-id",
  );
  assert.equal(
    getTenantSiteUrl({
      id: "team-gold-system",
      domain: null,
      ...defaults,
    }),
    "/team-gold-system",
  );
});

test("tenant links omit slugs on custom domains", () => {
  const tenant = { slug: "internal-id", domain: "shop.example.com" };
  assert.equal(
    tenantHref(tenant, "/products/123", { customDomain: true }),
    "/products/123",
  );
  assert.equal(
    tenantHref({ slug: "internal-id", domain: null }, "/articles"),
    "/internal-id/articles",
  );
  assert.equal(
    tenantAbsoluteHref(tenant, "/checkout"),
    "https://shop.example.com/checkout",
  );
});

test("host resolution caches positive and negative tenant lookups", async () => {
  let calls = 0;
  const resolve = createTenantDomainCache(async (host) => {
    calls += 1;
    return host === "shop.example.com" || host === "www.shop.example.com"
      ? "tenant-123"
      : null;
  }, 60_000);
  assert.equal(await resolve("WWW.Shop.Example.com"), "tenant-123");
  assert.equal(await resolve("shop.example.com"), "tenant-123");
  assert.equal(await resolve("missing.example.com"), null);
  assert.equal(await resolve("missing.example.com"), null);
  assert.equal(calls, 3);
});
