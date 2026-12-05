import type { ThemeSettings } from "./theme-settings";

export function buildThemePreviewVars(theme: ThemeSettings) {
  return {
    '--color-primary': theme.primary,
    '--color-bg': theme.background,
    '--color-text': theme.text,
    '--color-accent': theme.accent,
    '--color-card': theme.card,
    '--color-surface': theme.card,
    '--theme-radius': '0.5rem',
  };
}

export function summarizeThemeChanges(oldTheme: ThemeSettings, newTheme: ThemeSettings): string[] {
  const changes: string[] = [];
  if (oldTheme.primary !== newTheme.primary) changes.push(`رنگ اصلی به ${newTheme.primary} تغییر کرد`);
  if (oldTheme.background !== newTheme.background) changes.push(`پس‌زمینه به ${newTheme.background} تغییر کرد`);
  if (oldTheme.text !== newTheme.text) changes.push(`رنگ متن به ${newTheme.text} تغییر کرد`);
  if (oldTheme.accent !== newTheme.accent) changes.push(`رنگ تاکیدی به ${newTheme.accent} تغییر کرد`);
  if (oldTheme.card !== newTheme.card) changes.push(`رنگ کارت به ${newTheme.card} تغییر کرد`);
  return changes;
}
