import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;
if (!url || !authToken) throw new Error("Missing Turso credentials");
const client = createClient({ url, authToken });
try {
  await client.batch([
    `CREATE TABLE IF NOT EXISTS market_prices (
      key TEXT PRIMARY KEY,
      value REAL NOT NULL,
      observed_at TEXT NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS market_price_overrides (
      tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
      key TEXT NOT NULL,
      value REAL NOT NULL CHECK (value > 0),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (tenant_id, key)
    )`,
  ], "write");
  console.log("Verified market price tables.");
} finally {
  await client.close();
}
