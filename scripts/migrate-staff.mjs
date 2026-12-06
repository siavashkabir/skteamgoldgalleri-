import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN?.trim().split(/\s+/)[0];
if (!url || !authToken) throw new Error("Missing Turso configuration.");

const client = createClient({ url, authToken });
try {
  await client.execute(`CREATE TABLE IF NOT EXISTS tenant_staff (
    user_id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    email TEXT NOT NULL,
    permissions TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (tenant_id, email)
  )`);
  console.log("Tenant staff table verified.");
} finally {
  client.close();
}
