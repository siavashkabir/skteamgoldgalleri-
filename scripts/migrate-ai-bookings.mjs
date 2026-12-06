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
  const result = await client.execute("PRAGMA table_info(bookings)");
  const columns = new Set(result.rows.map((row) => String(row.name)));
  const additions = [
    ["booking_time", "TEXT"],
    ["notes", "TEXT"],
    ["source", "TEXT NOT NULL DEFAULT 'website'"],
    ["conversation_id", "TEXT"],
  ];
  for (const [name, definition] of additions) {
    if (!columns.has(name)) {
      await client.execute(`ALTER TABLE bookings ADD COLUMN ${name} ${definition}`);
    }
  }
  await client.execute(
    "CREATE UNIQUE INDEX IF NOT EXISTS bookings_ai_conversation_unique_idx ON bookings(conversation_id) WHERE conversation_id IS NOT NULL",
  );
  console.log("Verified AI booking fields.");
} finally {
  await client.close();
}
