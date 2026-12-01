async function requiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value.trim();
}

async function main() {
  const { createClient } = await import("@libsql/client");
  const client = createClient({
    url: await requiredEnv("TURSO_DATABASE_URL"),
    authToken: await requiredEnv("TURSO_AUTH_TOKEN"),
  });

  try {
    const [modulesResult, businessTypeResult] = await Promise.all([
      client.execute(
        `UPDATE tenants SET enabled_modules = '["ecommerce"]'
         WHERE enabled_modules IS NULL
            OR enabled_modules = ''
            OR enabled_modules = 'null'`,
      ),
      client.execute(
        `UPDATE tenants SET business_type = 'ecommerce'
         WHERE business_type IS NULL OR business_type = ''`,
      ),
    ]);

    console.log(
      `Fixed ${modulesResult.rowsAffected ?? 0} enabled_modules rows and ${businessTypeResult.rowsAffected ?? 0} business_type rows.`,
    );
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
