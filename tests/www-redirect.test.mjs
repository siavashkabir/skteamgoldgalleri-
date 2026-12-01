import assert from "node:assert/strict";
import { test } from "node:test";
import { getWwwRedirectHost } from "../src/lib/www-redirect.ts";

test("redirects apex domains to www", () => {
  assert.equal(getWwwRedirectHost("example.com"), "www.example.com");
  assert.equal(getWwwRedirectHost("Example.com:443"), "www.example.com");
  assert.equal(getWwwRedirectHost("shop.co.ir"), "www.shop.co.ir");
});

test("leaves www, subdomains, IPs and platform hosts alone", () => {
  for (const host of [
    "www.example.com",
    "shop.example.com",
    "www.shop.co.ir",
    "localhost:3000",
    "127.0.0.1",
    "app.sk-team-it.workers.dev",
  ]) {
    assert.equal(getWwwRedirectHost(host), null, host);
  }
});
