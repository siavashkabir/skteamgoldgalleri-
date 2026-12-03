export function normalizeTenantDomain(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizeTenantHost(value: string): string {
  return normalizeTenantDomain(value)
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/:\d+$/, "")
    .replace(/\.$/, "")
    .replace(/^www\./, "");
}

export function isValidTenantDomain(value: string): boolean {
  const domain = normalizeTenantHost(value);
  return (
    domain.length <= 253 &&
    domain.includes(".") &&
    domain.split(".").every((label) =>
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label),
    )
  );
}

export function getTenantSiteUrl({
  id,
  domain,
}: {
  id: string;
  domain: string | null;
  defaultTenantId: string;
  defaultStoreSlug: string;
}): string {
  const host = domain ? normalizeTenantHost(domain) : "";
  if (host && isValidTenantDomain(host)) {
    return `https://${host}`;
  }
  return `/${encodeURIComponent(id)}`;
}