import type { ThemeSettings } from "./theme-settings";

function hexToRgb(hex: string) {
  const bigint = parseInt(hex.replace('#', ''), 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return [r, g, b];
}

function getLuminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map(v => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getContrastRatio(hex1: string, hex2: string) {
  const l1 = getLuminance(hex1);
  const l2 = getLuminance(hex2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function findContrastIssues(theme: ThemeSettings): string[] {
  const issues: string[] = [];
  
  const checkContrast = (fg: string | undefined, bg: string | undefined, label: string) => {
    if (!fg || !bg) return;
    if (!fg.startsWith('#') || !bg.startsWith('#')) return;
    try {
      const ratio = getContrastRatio(fg, bg);
      if (ratio < 4.5) {
        issues.push(`کنتراست ${label} کم است (نسبت: ${ratio.toFixed(1)}). خوانایی پایین است.`);
      }
    } catch (e) {}
  };

  checkContrast(theme.text, theme.background, "متن روی پس‌زمینه");
  checkContrast(theme.text, theme.card, "متن روی کارت‌ها");
  checkContrast(theme.primary, theme.background, "رنگ اصلی روی پس‌زمینه");
  checkContrast(theme.accent, theme.background, "رنگ تاکیدی روی پس‌زمینه");

  return issues;
}
