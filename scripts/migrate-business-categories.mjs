import fs from "node:fs";
import path from "node:path";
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

const configRoot = path.resolve(import.meta.dirname, "../src/config/business-types");
const DEFAULT_TENANT_ID = "team-gold-system";

try {
  await client.execute(`CREATE TABLE IF NOT EXISTS business_categories (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    label TEXT NOT NULL,
    default_config TEXT NOT NULL
  )`);

  const configs = fs
    .readdirSync(configRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) =>
      JSON.parse(fs.readFileSync(path.join(configRoot, entry.name, "default-config.json"), "utf8")),
    );
  for (const config of configs) {
    await client.execute({
      sql: `INSERT INTO business_categories (id, group_id, label, default_config)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              group_id = excluded.group_id,
              label = excluded.label,
              default_config = excluded.default_config`,
      args: [config.id, config.group, config.label, JSON.stringify(config)],
    });
  }

  // The gold price widgets used to follow "ecommerce"; keep them only for the
  // gold store itself and tenants already typed as gold & jewelry.
  const tenants = await client.execute(
    "SELECT id, business_type, enabled_modules FROM tenants",
  );
  let updated = 0;
  for (const tenant of tenants.rows) {
    const type = tenant.business_type === null ? "" : String(tenant.business_type).trim();
    const isGold =
      String(tenant.id) === DEFAULT_TENANT_ID ||
      type === "gold-jewelry" ||
      type === "طلا و جواهر";
    if (!isGold) continue;
    const modules = JSON.parse(String(tenant.enabled_modules));
    if (modules.includes("gold_prices")) continue;
    await client.execute({
      sql: "UPDATE tenants SET enabled_modules = ?, business_type = ? WHERE id = ?",
      args: [JSON.stringify([...modules, "gold_prices"]), "gold-jewelry", tenant.id],
    });
    updated += 1;
  }

  const count = await client.execute("SELECT COUNT(*) AS total FROM business_categories");
  if (Number(count.rows[0].total) < configs.length) {
    throw new Error("business_categories verification failed.");
  }
  console.log(`Seeded ${configs.length} business categories; enabled gold_prices for ${updated} tenant(s).`);
} finally {
  await client.close();
}
