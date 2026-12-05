import { createClient } from "@libsql/client";

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

const client = createClient({
  url: requiredEnv("TURSO_DATABASE_URL"),
  authToken: requiredEnv("TURSO_AUTH_TOKEN"),
});

try {
  await client.execute(`CREATE TABLE IF NOT EXISTS ai_section_models (
    tenant_id TEXT NOT NULL,
    section TEXT NOT NULL,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (tenant_id, section)
  )`);

  const info = await client.execute("PRAGMA table_info(ai_section_models)");
  const columns = new Set(info.rows.map((row) => row.name));
  const missing = ["tenant_id", "section", "provider", "model", "updated_at"].filter(
    (column) => !columns.has(column),
  );
  if (missing.length) {
    throw new Error(`ai_section_models migration failed: ${missing.join(", ")}`);
  }
  console.log("Verified ai_section_models table (per-section senior model settings).");
} finally {
  await client.close();
}
