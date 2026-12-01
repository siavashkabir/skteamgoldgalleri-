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

async function ensureColumn(table, column, definition) {
  const result = await client.execute(`PRAGMA table_info(${table})`);
  if (!result.rows.some((row) => row.name === column)) {
    await client.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

try {
  const tenants = await client.execute("PRAGMA table_info(tenants)");
  const products = await client.execute("PRAGMA table_info(products)");
  if (!tenants.rows.length || !products.rows.length) {
    throw new Error("Run db:init before applying platform modules migration.");
  }

  for (const [column, definition] of [
    ["business_type", "TEXT"],
    ["enabled_modules", `TEXT NOT NULL DEFAULT '["ecommerce","gallery"]'`],
    ["kyc_data", "TEXT NOT NULL DEFAULT '{}'"],
    ["license_url", "TEXT"],
    ["legal_agreed_at", "TEXT"],
  ]) {
    await ensureColumn("tenants", column, definition);
  }
  for (const [column, definition] of [
    ["custom_fields", "TEXT NOT NULL DEFAULT '{}'"],
    ["images", "TEXT NOT NULL DEFAULT '[]'"],
  ]) {
    await ensureColumn("products", column, definition);
  }

  await client.execute(`CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    service_id TEXT,
    booking_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
  )`);

  await client.execute(`CREATE TABLE IF NOT EXISTS articles (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    title TEXT NOT NULL,
    slug TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    cover_image TEXT,
    is_published INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (tenant_id, slug)
  )`);

  await client.execute(`CREATE TABLE IF NOT EXISTS reels (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    title TEXT NOT NULL,
    video_url TEXT NOT NULL,
    thumbnail_url TEXT,
    caption TEXT NOT NULL DEFAULT '',
    is_published INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await client.execute(`CREATE TABLE IF NOT EXISTS reel_settings (
    tenant_id TEXT PRIMARY KEY REFERENCES tenants(id),
    show_logo INTEGER NOT NULL DEFAULT 1,
    logo_position TEXT NOT NULL DEFAULT 'top-right',
    logo_size INTEGER NOT NULL DEFAULT 96,
    logo_opacity INTEGER NOT NULL DEFAULT 90,
    show_preroll INTEGER NOT NULL DEFAULT 1,
    show_postroll INTEGER NOT NULL DEFAULT 1,
    allow_download INTEGER NOT NULL DEFAULT 0,
    max_duration INTEGER NOT NULL DEFAULT 60,
    text_font TEXT NOT NULL DEFAULT 'Vazirmatn, Arial',
    text_size INTEGER NOT NULL DEFAULT 42,
    text_color TEXT NOT NULL DEFAULT '#ffffff',
    subtitle_font TEXT NOT NULL DEFAULT 'Vazirmatn, Arial',
    subtitle_size INTEGER NOT NULL DEFAULT 34,
    subtitle_color TEXT NOT NULL DEFAULT '#ffffff',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await client.execute(`CREATE TABLE IF NOT EXISTS tenant_settings (
    tenant_id TEXT PRIMARY KEY REFERENCES tenants(id),
    zarinpal_merchant_id TEXT,
    zarinpal_enabled INTEGER NOT NULL DEFAULT 0,
    sms_api_key TEXT,
    sms_enabled INTEGER NOT NULL DEFAULT 0,
    shipping_config TEXT NOT NULL DEFAULT '{}',
    otp_template TEXT,
    order_sms_template TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await client.execute(`CREATE TABLE IF NOT EXISTS coupons (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    code TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('percent','fixed')),
    value REAL NOT NULL CHECK (value >= 0),
    expires_at TEXT,
    minimum_total REAL NOT NULL DEFAULT 0,
    usage_limit INTEGER,
    used_count INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (tenant_id, code)
  )`);
  await client.execute(`CREATE TABLE IF NOT EXISTS otp_codes (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    phone TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    used INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  await client.execute(`CREATE TABLE IF NOT EXISTS page_views (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    path TEXT NOT NULL,
    viewed_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);

  const [verifiedTenants, verifiedProducts, verifiedBookings] = await Promise.all([
    client.execute("PRAGMA table_info(tenants)"),
    client.execute("PRAGMA table_info(products)"),
    client.execute(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'bookings'`,
    ),
  ]);
  const verifiedArticles = await client.execute(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'articles'`,
  );
  const verifiedReels = await client.execute(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'reels'`,
  );
  const verifiedReelSettings = await client.execute(
    `SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'reel_settings'`,
  );
  const tenantColumns = new Set(verifiedTenants.rows.map((row) => row.name));
  const productColumns = new Set(verifiedProducts.rows.map((row) => row.name));
  const missing = [
    ...["business_type", "enabled_modules", "kyc_data", "license_url", "legal_agreed_at"]
      .filter((column) => !tenantColumns.has(column))
      .map((column) => `tenants.${column}`),
    ...["custom_fields", "images"]
      .filter((column) => !productColumns.has(column))
      .map((column) => `products.${column}`),
  ];
  if (missing.length || !verifiedBookings.rows.length || !verifiedArticles.rows.length || !verifiedReels.rows.length || !verifiedReelSettings.rows.length) {
    throw new Error(
      `Platform modules migration verification failed: ${missing.join(", ") || "bookings"}`,
    );
  }

  console.log("Verified tenant onboarding, product custom fields/images, and bookings schema.");
} finally {
  await client.close();
}
