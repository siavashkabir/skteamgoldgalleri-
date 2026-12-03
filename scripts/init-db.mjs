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

const schema = [
  `CREATE TABLE IF NOT EXISTS tenants (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    domain TEXT,
    description TEXT,
    logo_url TEXT,
    hero_title TEXT,
    hero_subtitle TEXT,
    phone_numbers TEXT NOT NULL DEFAULT '[]',
    address_text TEXT,
    location_url TEXT,
    social_links TEXT NOT NULL DEFAULT '{}',
    toman_rate REAL,
    instagram_url TEXT,
    telegram_url TEXT,
    whatsapp_url TEXT,
    theme_settings TEXT NOT NULL DEFAULT '{"primary":"#d4af37","background":"#0a0a0a","text":"#ffffff","accent":"#e2c16d","card":"#151514","bgImageUrl":null,"bgOpacity":45}',
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'trial', 'suspended')),
    expiry_date TEXT,
    owner_email TEXT,
    business_type TEXT,
    template_id TEXT NOT NULL DEFAULT 'luxury',
    enabled_modules TEXT NOT NULL DEFAULT '["ecommerce","gallery"]',
    kyc_data TEXT NOT NULL DEFAULT '{}',
    license_url TEXT,
    legal_agreed_at TEXT,
    ai_config TEXT NOT NULL DEFAULT '{}',
    enabled_currencies TEXT NOT NULL DEFAULT '["USD","EUR","AED","TRY","CNY"]',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    role TEXT NOT NULL,
    full_name TEXT,
    first_name TEXT,
    last_name TEXT,
    national_id TEXT,
    mobile TEXT,
    email TEXT,
    address TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    name TEXT NOT NULL,
    parent_id TEXT REFERENCES categories(id)
  )`,
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    name TEXT NOT NULL,
    price REAL NOT NULL,
    weight REAL,
    description TEXT,
    image_url TEXT,
    category_id TEXT REFERENCES categories(id),
    is_visible INTEGER NOT NULL DEFAULT 1 CHECK (is_visible IN (0, 1)),
    condition TEXT NOT NULL DEFAULT 'new' CHECK (condition IN ('new', 'used')),
    labor_percentage REAL NOT NULL DEFAULT 0 CHECK (labor_percentage >= 0),
    specifications TEXT NOT NULL DEFAULT '{}',
    custom_fields TEXT NOT NULL DEFAULT '{}',
    images TEXT NOT NULL DEFAULT '[]'
  )`,
  `CREATE TABLE IF NOT EXISTS cart_items (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    customer_id TEXT NOT NULL REFERENCES profiles(id),
    product_id TEXT NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (tenant_id, customer_id, product_id)
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    customer_id TEXT NOT NULL REFERENCES profiles(id),
    status TEXT NOT NULL DEFAULT 'pending',
    total REAL NOT NULL DEFAULT 0,
    customer_name TEXT,
    customer_phone TEXT,
    customer_address TEXT,
    shipping_city TEXT,
    shipping_postal_code TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES orders(id),
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    customer_id TEXT NOT NULL REFERENCES profiles(id),
    product_id TEXT NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price REAL NOT NULL CHECK (unit_price >= 0)
  )`,
  `CREATE TABLE IF NOT EXISTS custom_orders (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    customer_id TEXT NOT NULL REFERENCES profiles(id),
    image_url TEXT NOT NULL,
    description TEXT NOT NULL,
    contact_info TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    service_id TEXT,
    booking_date TEXT NOT NULL,
    booking_time TEXT,
    notes TEXT,
    source TEXT NOT NULL DEFAULT 'website',
    conversation_id TEXT,
    status TEXT NOT NULL DEFAULT 'pending'
  )`,
  `CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    product_id TEXT NOT NULL REFERENCES products(id),
    user_id TEXT NOT NULL REFERENCES profiles(id),
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (tenant_id, product_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS wishlist (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    customer_id TEXT NOT NULL REFERENCES profiles(id),
    product_id TEXT NOT NULL REFERENCES products(id),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (tenant_id, customer_id, product_id)
  )`,
  `CREATE TABLE IF NOT EXISTS reel_settings (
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
  )`,
  `CREATE TABLE IF NOT EXISTS reels (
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
  )`,
  `CREATE TABLE IF NOT EXISTS platform_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS master_tools (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    icon TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS master_settings (
    id TEXT PRIMARY KEY DEFAULT 'global',
    banner_text TEXT NOT NULL DEFAULT ''
  )`,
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
];

async function ensureColumn(table, column, definition) {
  const result = await client.execute(`PRAGMA table_info(${table})`);
  const columns = new Set(result.rows.map((row) => row.name));
  if (!columns.has(column)) {
    await client.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

try {
  await client.batch(schema, "write");
  await client.batch(
    [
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

  for (const [column, definition] of [
    ["description", "TEXT"],
    ["logo_url", "TEXT"],
    ["hero_title", "TEXT"],
    ["hero_subtitle", "TEXT"],
    ["phone_numbers", "TEXT NOT NULL DEFAULT '[]'"],
    ["address_text", "TEXT"],
    ["location_url", "TEXT"],
    ["social_links", "TEXT NOT NULL DEFAULT '{}'"],
    ["toman_rate", "REAL"],
    ["instagram_url", "TEXT"],
    ["telegram_url", "TEXT"],
    ["whatsapp_url", "TEXT"],
    ["theme_settings", `TEXT NOT NULL DEFAULT '{"primary":"#d4af37","background":"#0a0a0a","text":"#ffffff","accent":"#e2c16d","card":"#151514","bgImageUrl":null,"bgOpacity":45}'`],
    ["status", "TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'trial', 'suspended'))"],
    ["expiry_date", "TEXT"],
    ["owner_email", "TEXT"],
    ["business_type", "TEXT"],
    ["template_id", "TEXT NOT NULL DEFAULT 'luxury'"],
    ["enabled_modules", `TEXT NOT NULL DEFAULT '["ecommerce","gallery"]'`],
    ["kyc_data", "TEXT NOT NULL DEFAULT '{}'"],
    ["license_url", "TEXT"],
    ["legal_agreed_at", "TEXT"],
  ]) {
    await ensureColumn("tenants", column, definition);
  }

  for (const [column, definition] of [
    ["tenant_id", "TEXT REFERENCES tenants(id)"],
    ["name", "TEXT"],
    ["category_id", "TEXT REFERENCES categories(id)"],
    ["is_visible", "INTEGER NOT NULL DEFAULT 1 CHECK (is_visible IN (0, 1))"],
    ["condition", "TEXT NOT NULL DEFAULT 'new' CHECK (condition IN ('new', 'used'))"],
    ["labor_percentage", "REAL NOT NULL DEFAULT 0 CHECK (labor_percentage >= 0)"],
    ["specifications", "TEXT NOT NULL DEFAULT '{}'"],
    ["custom_fields", "TEXT NOT NULL DEFAULT '{}'"],
    ["images", "TEXT NOT NULL DEFAULT '[]'"],
  ]) {
    await ensureColumn("products", column, definition);
  }

  await ensureColumn("categories", "parent_id", "TEXT REFERENCES categories(id)");

  for (const [column, definition] of [
    ["first_name", "TEXT"],
    ["last_name", "TEXT"],
    ["national_id", "TEXT"],
    ["mobile", "TEXT"],
    ["email", "TEXT"],
    ["address", "TEXT"],
  ]) {
    await ensureColumn("profiles", column, definition);
  }

  for (const [column, definition] of [
    ["customer_name", "TEXT"],
    ["customer_phone", "TEXT"],
    ["customer_address", "TEXT"],
    ["shipping_city", "TEXT"],
    ["shipping_postal_code", "TEXT"],
  ]) {
    await ensureColumn("orders", column, definition);
  }

  await client.execute(
    `UPDATE tenants
     SET owner_email = (
       SELECT lower(trim(p.email))
       FROM profiles p
       WHERE p.tenant_id = tenants.id
         AND p.role = 'tenant_admin'
         AND p.email IS NOT NULL
         AND trim(p.email) <> ''
       ORDER BY p.rowid
       LIMIT 1
     )
     WHERE owner_email IS NULL OR trim(owner_email) = ''`,
  );
  const duplicateOwners = await client.execute(
    `SELECT lower(trim(owner_email)) AS normalized_email
     FROM tenants WHERE owner_email IS NOT NULL AND trim(owner_email) <> ''
     GROUP BY lower(trim(owner_email)) HAVING COUNT(*) > 1 LIMIT 1`,
  );
  if (duplicateOwners.rows.length) {
    throw new Error(
      "Multiple tenants share an owner email; assign distinct tenant owner emails before initializing.",
    );
  }
  await client.execute(
    `CREATE UNIQUE INDEX IF NOT EXISTS tenants_owner_email_unique
     ON tenants (lower(trim(owner_email)))
     WHERE owner_email IS NOT NULL AND trim(owner_email) <> ''`,
  );

  const productColumns = new Set(
    (await client.execute("PRAGMA table_info(products)")).rows.map(
      (row) => row.name,
    ),
  );
  if (productColumns.has("title")) {
    await client.execute(
      "UPDATE products SET name = title WHERE name IS NULL AND title IS NOT NULL",
    );
  }
  if (productColumns.has("is_active")) {
    await client.execute(
      "UPDATE products SET is_visible = is_active WHERE is_active IS NOT NULL",
    );
  }

  const result = await client.execute(
    `SELECT name FROM sqlite_master
     WHERE type = 'table'
       AND name IN ('tenants', 'profiles', 'categories', 'products',
                    'cart_items', 'orders', 'order_items', 'custom_orders',
                    'reviews', 'wishlist', 'platform_settings', 'master_tools',
                    'master_settings', 'bookings', 'ai_providers',
                    'ai_conversations', 'ai_messages')`,
  );
  const createdTables = new Set(result.rows.map((row) => row.name));
  const expectedTables = [
    "tenants",
    "profiles",
    "categories",
    "products",
    "cart_items",
    "orders",
    "order_items",
    "custom_orders",
    "reviews",
    "wishlist",
    "platform_settings",
    "master_tools",
    "master_settings",
    "bookings",
    "ai_providers",
    "ai_conversations",
    "ai_messages",
  ];
  const missingTables = expectedTables.filter(
    (table) => !createdTables.has(table),
  );

  if (missingTables.length > 0) {
    throw new Error(`Table verification failed: ${missingTables.join(", ")}`);
  }

  await client.execute({
    sql: "UPDATE tenants SET name = ? WHERE id = ?",
    args: ["گالری طلای امیر", "team-gold-system"],
  });

  await client.batch(
    [
      {
        sql: `INSERT OR IGNORE INTO master_tools (id, name, url, icon, "order")
              VALUES (?, ?, ?, ?, ?)`,
        args: ["c772441e-8e88-4a2d-bff0-0d221ec48273", "پنل سرور", "https://server.skteam.ir", "🖥️", 1],
      },
      {
        sql: `INSERT OR IGNORE INTO master_tools (id, name, url, icon, "order")
              VALUES (?, ?, ?, ?, ?)`,
        args: ["f2f827d2-51f2-4c1b-92f6-26e9bc30ad2a", "ربات اینستاگرام", "https://insta-bot.sk-team-it.workers.dev/owner", "📸", 2],
      },
      {
        sql: `INSERT OR IGNORE INTO master_tools (id, name, url, icon, "order")
              VALUES (?, ?, ?, ?, ?)`,
        args: ["b9ac4a89-0083-456d-bdc8-3da3c297dbef", "سایت اصلی", "https://skteam.ir", "🌐", 3],
      },
      `INSERT OR IGNORE INTO master_settings (id, banner_text) VALUES ('global', '')`,
    ],
    "write",
  );

  console.log(`Verified tables: ${expectedTables.join(", ")}`);
} finally {
  await client.close();
}
