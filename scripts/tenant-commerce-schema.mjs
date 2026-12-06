export const tenantCommerceSchema = [
  `CREATE TABLE IF NOT EXISTS tenant_cart_items (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    customer_id TEXT NOT NULL REFERENCES profiles(id),
    product_id TEXT NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (tenant_id, customer_id, product_id)
  )`,
  `CREATE TABLE IF NOT EXISTS tenant_orders (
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
  `CREATE TABLE IF NOT EXISTS tenant_order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES tenant_orders(id),
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    customer_id TEXT NOT NULL REFERENCES profiles(id),
    product_id TEXT NOT NULL REFERENCES products(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price REAL NOT NULL CHECK (unit_price >= 0)
  )`,
  `CREATE TABLE IF NOT EXISTS tenant_custom_orders (
    id TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(id),
    customer_id TEXT NOT NULL REFERENCES profiles(id),
    image_url TEXT NOT NULL,
    description TEXT NOT NULL,
    contact_info TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
];

export async function migrateTenantCommerce(client) {
  const expected = {
    tenant_cart_items: ["id", "tenant_id", "customer_id", "product_id", "quantity", "created_at"],
    tenant_orders: ["id", "tenant_id", "customer_id", "status", "total", "customer_name", "customer_phone", "customer_address", "shipping_city", "shipping_postal_code", "created_at"],
    tenant_order_items: ["id", "order_id", "tenant_id", "customer_id", "product_id", "quantity", "unit_price"],
    tenant_custom_orders: ["id", "tenant_id", "customer_id", "image_url", "description", "contact_info", "status", "created_at"],
  };
  const transaction = await client.transaction("write");
  try {
    for (const table of ["cart_items", "orders", "order_items", "custom_orders"]) {
      const exists = await transaction.execute({
        sql: "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?",
        args: [table],
      });
      if (exists.rows.length) {
        const count = await transaction.execute(`SELECT COUNT(*) AS count FROM "${table}"`);
        if (Number(count.rows[0].count) > 0) {
          throw new Error(`Legacy ${table} contains data; migrate it explicitly before switching application versions.`);
        }
      }
    }
    for (const statement of tenantCommerceSchema) await transaction.execute(statement);
    for (const [table, columns] of Object.entries(expected)) {
      const schema = await transaction.execute(`PRAGMA table_info("${table}")`);
      const actual = new Set(schema.rows.map((row) => row.name));
      const missing = columns.filter((column) => !actual.has(column));
      if (missing.length) throw new Error(`Incomplete ${table} schema: ${missing.join(", ")}`);
    }
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}
