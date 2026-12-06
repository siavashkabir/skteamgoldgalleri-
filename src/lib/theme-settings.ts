export type ThemeSettings = {
  primary: string;
  background: string;
  text: string;
  accent: string;
  card: string;
  bgImageUrl?: string | null;
  bgOpacity: number;
  glassEffect: 'none' | 'subtle' | 'strong';
};

export function isThemeColor(color: string): boolean {
  return /^#([0-9A-F]{3}){1,2}$/i.test(color);
}
