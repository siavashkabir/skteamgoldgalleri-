export function normalizeTenantDomain(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidTenantDomain(value: string): boolean {
  const domain = normalizeTenantDomain(value);
  return (
    domain.length <= 253 &&
    domain.includes(".") &&
    domain.split(".").every((label) =>
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label),
    )
  );
}