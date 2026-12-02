import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isValidTenantDomain,
  normalizeTenantHost,
} from "../src/lib/tenant-domain.ts";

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
