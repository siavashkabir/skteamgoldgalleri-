export type MasterAiProposal = {
  tenant?: Record<string, unknown>;
  categories?: Array<Record<string, unknown>>;
  products?: Array<Record<string, unknown>>;
  articles?: Array<Record<string, unknown>>;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

/** Preserve unchanged parts of a pending draft when the assistant returns a partial refinement. */
export function mergeMasterAiProposals(
  current: MasterAiProposal | null,
  incoming: MasterAiProposal | null,
): MasterAiProposal | null {
  if (!current) return incoming;
  if (!incoming) return current;

  const currentTenant = asRecord(current.tenant) ?? {};
  const incomingTenant = asRecord(incoming.tenant) ?? {};
  const currentTheme = asRecord(currentTenant.theme) ?? {};
  const incomingTheme = asRecord(incomingTenant.theme) ?? {};
  const currentCopy = asRecord(currentTheme.copy) ?? {};
  const incomingCopy = asRecord(incomingTheme.copy) ?? {};
  const hasTheme = Object.keys(currentTheme).length > 0 || Object.keys(incomingTheme).length > 0;
  const hasCopy = Object.keys(currentCopy).length > 0 || Object.keys(incomingCopy).length > 0;

  const merged: MasterAiProposal = {
    ...current,
    ...incoming,
  };

  if (current.tenant || incoming.tenant) {
    merged.tenant = {
      ...currentTenant,
      ...incomingTenant,
      ...(hasTheme
        ? {
            theme: {
              ...currentTheme,
              ...incomingTheme,
              ...(hasCopy ? { copy: { ...currentCopy, ...incomingCopy } } : {}),
            },
          }
        : {}),
    };
  }

  if (!Array.isArray(incoming.categories) && Array.isArray(current.categories)) {
    merged.categories = current.categories;
  }
  if (!Array.isArray(incoming.products) && Array.isArray(current.products)) {
    merged.products = current.products;
  }
  // متن مقالهٔ پیش‌نویس با پاسخ‌های بعدی از دست نرود؛ فقط وقتی جایگزین می‌شود
  // که مدل واقعاً فهرست تازه‌ای از مقاله‌ها بفرستد.
  if (!Array.isArray(incoming.articles) && Array.isArray(current.articles)) {
    merged.articles = current.articles;
  }

  return merged;
}
