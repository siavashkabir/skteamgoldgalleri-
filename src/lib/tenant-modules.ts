export const TENANT_MODULES = [
  "ecommerce",
  "booking",
  "gallery",
  "tourism",
  "corporate",
] as const;

export type TenantModule = (typeof TENANT_MODULES)[number];

export function parseTenantModules(value: unknown): TenantModule[] {
  let parsed: unknown;
  try {
    parsed = typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    console.warn("[tenant-modules] invalid JSON, using empty array");
    return [];
  }
  if (!Array.isArray(parsed)) {
    console.warn("[tenant-modules] not an array, using empty array");
    return [];
  }
  return parsed.filter(
    (m): m is TenantModule =>
      typeof m === "string" && TENANT_MODULES.includes(m as TenantModule),
  );
}

export function hasTenantModule(
  modules: readonly TenantModule[],
  module: TenantModule,
): boolean {
  return modules.includes(module);
}
