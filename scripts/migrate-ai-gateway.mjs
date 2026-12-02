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
  const tableDefinition = await client.execute(
    `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'ai_providers'`,
  );
  const oldSql =
    tableDefinition.rows[0]?.sql == null
      ? ""
      : String(tableDefinition.rows[0].sql);
  if (oldSql && !oldSql.includes("'custom'")) {
    await client.batch(
      [
        `ALTER TABLE ai_providers RENAME TO ai_providers_legacy`,
        `CREATE TABLE ai_providers (
          tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
          provider TEXT NOT NULL CHECK (provider IN ('groq', 'mistral', 'openrouter', 'custom')),
          api_key_encrypted TEXT,
          base_url TEXT NOT NULL,
          model TEXT NOT NULL,
          priority INTEGER NOT NULL DEFAULT 0,
          enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
          last_ping_at TEXT,
          last_ping_ok INTEGER,
          last_ping_error TEXT,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now')),
          PRIMARY KEY (tenant_id, provider)
        )`,
        `INSERT INTO ai_providers (
          tenant_id, provider, api_key_encrypted, base_url, model, priority,
          enabled, last_ping_at, last_ping_ok, last_ping_error, created_at, updated_at
        )
        SELECT tenant_id, provider, api_key_encrypted, base_url, model, priority,
          enabled, last_ping_at, last_ping_ok, last_ping_error, created_at, updated_at
        FROM ai_providers_legacy`,
        `DROP TABLE ai_providers_legacy`,
      ],
      "write",
    );
  }

  await client.batch(
    [
      `CREATE TABLE IF NOT EXISTS ai_providers (
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        provider TEXT NOT NULL CHECK (provider IN ('groq', 'mistral', 'openrouter', 'custom')),
        api_key_encrypted TEXT,
        base_url TEXT NOT NULL,
        model TEXT NOT NULL,
        priority INTEGER NOT NULL DEFAULT 0,
        enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
        last_ping_at TEXT,
        last_ping_ok INTEGER,
        last_ping_error TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (tenant_id, provider)
      )`,
      `CREATE TABLE IF NOT EXISTS ai_conversations (
        id TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        customer_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
        visitor_id TEXT,
        title TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE TABLE IF NOT EXISTS ai_messages (
        id TEXT PRIMARY KEY,
        conversation_id TEXT NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
        tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
        content TEXT NOT NULL,
        provider TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`,
      `CREATE INDEX IF NOT EXISTS ai_providers_tenant_priority_idx
        ON ai_providers (tenant_id, enabled, priority)`,
      `CREATE INDEX IF NOT EXISTS ai_conversations_tenant_updated_idx
        ON ai_conversations (tenant_id, updated_at DESC)`,
      `CREATE INDEX IF NOT EXISTS ai_conversations_visitor_idx
        ON ai_conversations (tenant_id, visitor_id, updated_at DESC)`,
      `CREATE INDEX IF NOT EXISTS ai_messages_conversation_idx
        ON ai_messages (conversation_id, created_at)`,
    ],
    "write",
  );

  const expected = ["ai_providers", "ai_conversations", "ai_messages"];
  const found = await client.execute(
    `SELECT name FROM sqlite_master WHERE type = 'table'
     AND name IN ('ai_providers', 'ai_conversations', 'ai_messages')`,
  );
  const tables = new Set(found.rows.map((row) => String(row.name)));
  const missing = expected.filter((name) => !tables.has(name));
  if (missing.length) {
    throw new Error(`AI table verification failed: ${missing.join(", ")}`);
  }
  console.log(`Verified AI gateway tables: ${expected.join(", ")}`);
} finally {
  await client.close();
}
