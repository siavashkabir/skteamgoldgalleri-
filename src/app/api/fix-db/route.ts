import { getSuperAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({ error: "Method not allowed" }, { status: 405 });
}

export async function POST() {
  await getSuperAdminContext();
  const queries = [
    "ALTER TABLE tenants ADD COLUMN show_header_widget INTEGER DEFAULT 1",
    "ALTER TABLE tenants ADD COLUMN show_chart INTEGER DEFAULT 1",
    "ALTER TABLE tenants ADD COLUMN chart_type TEXT DEFAULT 'line'",
    "ALTER TABLE tenants ADD COLUMN chart_color TEXT DEFAULT '#d4af37'",
    "ALTER TABLE tenants ADD COLUMN enabled_currencies TEXT DEFAULT '[\"USD\",\"EUR\",\"AED\",\"TRY\",\"CNY\"]'",
    "ALTER TABLE tenants ADD COLUMN business_features TEXT",
    "ALTER TABLE products ADD COLUMN inventory INTEGER DEFAULT 0",
    "ALTER TABLE products ADD COLUMN stock INTEGER DEFAULT 0",
  ];
  for (const sql of queries) {
    try {
      await db.execute(sql);
    } catch (error) {
      if (
        error instanceof Error &&
        !/duplicate|already exists/i.test(error.message)
      ) {
        throw error;
      }
    }
  }
  return NextResponse.json({ ok: true });
}
