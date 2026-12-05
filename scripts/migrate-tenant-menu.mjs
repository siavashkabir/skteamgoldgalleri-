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
  const tenants = await client.execute("PRAGMA table_info(tenants)");
  if (!tenants.rows.length) {
    throw new Error("The tenants table does not exist. Run db:init first.");
  }
  if (!tenants.rows.some((row) => row.name === "menu_settings")) {
    await client.execute("ALTER TABLE tenants ADD COLUMN menu_settings TEXT");
  }

  const verified = await client.execute("PRAGMA table_info(tenants)");
  if (!verified.rows.some((row) => row.name === "menu_settings")) {
    throw new Error("menu_settings migration verification failed.");
  }
  console.log("Verified tenants.menu_settings (storefront menu order, visibility and labels).");
} finally {
  await client.close();
}
