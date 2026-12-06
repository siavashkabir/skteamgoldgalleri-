import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;
if (!url || !authToken) throw new Error("Missing Turso credentials");
const client = createClient({ url, authToken });
try {
  const result = await client.execute(`
    UPDATE tenants
    SET enabled_currencies = '["USD","EUR","AED","TRY","CNY"]'
    WHERE lower(business_type) IN ('auto_parts', 'auto-parts', 'parts')
       OR (enabled_currencies IS NULL AND lower(business_type) LIKE '%auto%part%')
  `);
  console.log(`Updated ${result.rowsAffected} auto parts tenants.`);
} finally {
  await client.close();
}
