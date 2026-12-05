import { isThemeColor, type ThemeSettings } from "./theme-settings";

/**
 * روشنایی نسبی یک رنگ هگز طبق WCAG 2.1.
 */
export function relativeLuminance(hex: string): number {
  if (!isThemeColor(hex)) return 0;
  const value = hex.replace("#", "");
  const channels = [0, 2, 4].map((offset) => {
    const channel = Number.parseInt(value.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : Math.pow((channel + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

/**
 * نسبت کنتراست دو رنگ (۱ تا ۲۱). ۴.۵ حداقل برای متن معمولی است.
 */
export function contrastRatio(a: string, b: string): number {
  const first = relativeLuminance(a);
  const second = relativeLuminance(b);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * هشدارهای خوانایی تم.
 * این‌ها مانع ذخیره نمی‌شوند، ولی قبل از تأیید به مدیر نشان داده می‌شوند
 * تا تم زیبا اما ناخوانا روی فروشگاه واقعی نرود.
 */
export function findContrastIssues(theme: ThemeSettings): string[] {
  const issues: string[] = [];

  const textRatio = contrastRatio(theme.text, theme.background);
  if (textRatio < 4.5) {
    issues.push(
      `کنتراست متن با پس‌زمینه کم است (${textRatio.toFixed(1)}:۱؛ حداقل ۴.۵ لازم است).`,
    );
  }

  const primaryRatio = contrastRatio(theme.primary, theme.background);
  if (primaryRatio < 3) {
    issues.push(
      `رنگ اصلی روی پس‌زمینه به‌سختی دیده می‌شود (${primaryRatio.toFixed(1)}:۱؛ حداقل ۳ لازم است).`,
    );
  }

  const accentRatio = contrastRatio(theme.accent, theme.background);
  if (accentRatio < 3) {
    issues.push(
      `رنگ تاکیدی روی پس‌زمینه کم‌رنگ است (${accentRatio.toFixed(1)}:۱؛ حداقل ۳ لازم است).`,
    );
  }

  return issues;
}
