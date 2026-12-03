export type TenantDomainEntry = {
  slug: string | null;
  expiresAt: number;
};

export function createTenantDomainCache(
  load: (host: string) => Promise<string | null>,
  ttlMs = 60_000,
) {
  const cache = new Map<string, TenantDomainEntry>();
  return async (rawHost: string): Promise<string | null> => {
    const host = normalizeTenantHost(rawHost);
    if (!host) return null;
    const cached = cache.get(host);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.slug;
    }

    function normalizeTenantHost(value: string): string {
      return value
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/\/.*$/, "")
        .replace(/:\d+$/, "")
        .replace(/\.$/, "")
        .replace(/^www\./, "");
    }
    const slug = await load(host);
    cache.set(host, {
      slug,
      expiresAt: Date.now() + ttlMs,
    });
    return slug;
  };
}
