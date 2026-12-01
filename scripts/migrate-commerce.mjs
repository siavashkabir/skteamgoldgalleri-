import { createClient } from "@libsql/client";
import { migrateTenantCommerce } from "./tenant-commerce-schema.mjs";

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN?.trim().split(/\s+/)[0];
if (!url || !authToken) throw new Error("Missing Turso configuration.");

const client = createClient({ url, authToken });
try {
  await migrateTenantCommerce(client);
  console.log("Created or verified isolated tenant commerce tables. Legacy tables were preserved.");
} finally {
  await client.close();
}
