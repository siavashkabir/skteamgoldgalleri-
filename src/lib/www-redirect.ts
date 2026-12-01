// Public suffixes with two labels where the registrable domain has three.
const TWO_LABEL_SUFFIXES = new Set([
  "co.ir",
  "ac.ir",
  "org.ir",
  "net.ir",
  "gov.ir",
  "sch.ir",
  "id.ir",
  "co.uk",
  "org.uk",
  "com.au",
  "com.tr",
]);

// Platform-provided hosts that cannot (or must not) get a www alias.
const SKIPPED_SUFFIXES = [
  "workers.dev",
  "pages.dev",
  "vercel.app",
  "netlify.app",
  "github.dev",
  "app.github.dev",
  "localhost",
];

/**
 * Returns the www host an apex domain should redirect to, or null when the
 * host is already www, a subdomain, an IP address, or a platform host.
 */
export function getWwwRedirectHost(rawHost: string): string | null {
  const host = rawHost.trim().toLowerCase().replace(/:\d+$/, "");
  if (!host || !host.includes(".") || /^[\d.]+$/.test(host) || host.includes(":")) {
    return null;
  }
  if (SKIPPED_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`))) {
    return null;
  }
  const labels = host.split(".");
  const isApex =
    labels.length === 2 ||
    (labels.length === 3 && TWO_LABEL_SUFFIXES.has(labels.slice(1).join(".")));
  return isApex ? `www.${host}` : null;
}
