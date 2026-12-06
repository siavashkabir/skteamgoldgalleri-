import { createClient } from "@libsql/client";

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const client = createClient({
  url: requiredEnv("TURSO_DATABASE_URL"),
  authToken: requiredEnv("TURSO_AUTH_TOKEN"),
});

try {
  const result = await client.execute("PRAGMA table_info(tenants)");
  const columns = new Set(result.rows.map((row) => String(row.name)));
  const additions = [
    ["ai_persona_mode", "TEXT NOT NULL DEFAULT 'site'"],
    ["ai_allowed_topics", "TEXT NOT NULL DEFAULT ''"],
    ["ai_custom_prompt", "TEXT NOT NULL DEFAULT ''"],
    ["ai_config", "TEXT NOT NULL DEFAULT '{}'"],
    ["updated_at", "TEXT NOT NULL DEFAULT ''"],
  ];
  for (const [name, definition] of additions) {
    if (!columns.has(name)) {
      await client.execute(`ALTER TABLE tenants ADD COLUMN ${name} ${definition}`);
    }
  }
  console.log("Verified AI persona and content settings tenant columns.");
} finally {
  await client.close();
}
