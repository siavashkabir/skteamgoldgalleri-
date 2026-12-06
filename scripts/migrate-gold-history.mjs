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
  await client.execute(`CREATE TABLE IF NOT EXISTS gold_price_history (
    bucket INTEGER PRIMARY KEY,
    observed_at INTEGER NOT NULL,
    price REAL NOT NULL CHECK (price > 0)
  )`);
  console.log("Verified gold_price_history.");
} finally {
  await client.close();
}
