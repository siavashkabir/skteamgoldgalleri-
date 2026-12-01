export const STAFF_PERMISSIONS = [
  { id: "catalog", label: "محصولات و دسته‌بندی‌ها" },
  { id: "orders", label: "سفارش‌ها" },
  { id: "bookings", label: "رزروها" },
  { id: "customers", label: "مشتریان و تاریخچه سفارش‌ها" },
  { id: "custom_orders", label: "سفارش‌های اختصاصی" },
  { id: "settings", label: "تنظیمات فروشگاه" },
] as const;

export type StaffPermission = (typeof STAFF_PERMISSIONS)[number]["id"];

export function isStaffPermission(value: unknown): value is StaffPermission {
  return STAFF_PERMISSIONS.some((permission) => permission.id === value);
}

export function parseStaffPermissions(value: unknown): StaffPermission[] {
  const parsed: unknown = typeof value === "string" ? JSON.parse(value) : value;
  if (!Array.isArray(parsed) || !parsed.every(isStaffPermission)) {
    throw new Error("سطح دسترسی همکار معتبر نیست.");
  }
  return [...new Set(parsed)];
}
