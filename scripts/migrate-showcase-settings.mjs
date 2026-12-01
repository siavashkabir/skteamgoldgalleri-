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

async function ensureColumn(column) {
  const result = await client.execute("PRAGMA table_info(tenants)");
  if (!result.rows.some((row) => row.name === column)) {
    await client.execute(`ALTER TABLE tenants ADD COLUMN ${column} TEXT`);
  }
}

try {
  const tenants = await client.execute("PRAGMA table_info(tenants)");
  if (!tenants.rows.length) {
    throw new Error("The tenants table does not exist. Run db:init first.");
  }

  for (const column of [
    "showcase_badge",
    "showcase_title",
    "showcase_subtitle",
    "showcase_description",
    "footer_text",
    "custom_font_url",
  ]) {
    await ensureColumn(column);
  }

  const existingTenants = await client.execute(
    "SELECT id, business_type, enabled_modules FROM tenants",
  );
  for (const tenant of existingTenants.rows) {
    if (String(tenant.business_type ?? "").trim().toLowerCase() !== "gold") {
      continue;
    }
    let modules;
    try {
      modules =
        typeof tenant.enabled_modules === "string"
          ? JSON.parse(tenant.enabled_modules)
          : tenant.enabled_modules;
    } catch {
      throw new Error(`Invalid enabled_modules JSON for tenant ${tenant.id}.`);
    }
    if (!Array.isArray(modules) || !modules.every((item) => typeof item === "string")) {
      throw new Error(`Invalid enabled_modules value for tenant ${tenant.id}.`);
    }
    if (!modules.includes("gold_features")) {
      await client.execute({
        sql: "UPDATE tenants SET enabled_modules = ? WHERE id = ?",
        args: [JSON.stringify([...modules, "gold_features"]), tenant.id],
      });
    }
  }

  const verified = await client.execute("PRAGMA table_info(tenants)");
  const columns = new Set(verified.rows.map((row) => row.name));
  const missing = [
    "showcase_badge",
    "showcase_title",
    "showcase_subtitle",
    "showcase_description",
    "footer_text",
    "custom_font_url",
  ].filter((column) => !columns.has(column));
  if (missing.length) {
    throw new Error(`Showcase settings migration verification failed: ${missing.join(", ")}`);
  }
  console.log("Verified tenant showcase settings and gold_features module.");
} finally {
  await client.close();
}
