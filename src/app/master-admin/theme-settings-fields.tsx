"use client";

import { useState, type CSSProperties } from "react";
import {
  DEFAULT_THEME_SETTINGS,
  getTemplateThemePreset,
  resolveThemeSettings,
  type ThemeSettings,
} from "@/lib/theme-settings";
import { uploadImageDirect } from "@/lib/upload-client";
import { STOREFRONT_COPY_FIELDS } from "@/lib/storefront-copy";

type Props = {
  defaultValue?: ThemeSettings;
  defaultCurrencies?: string[];
  defaultMarketOverrides?: Record<string, number>;
  templateId?: Parameters<typeof getTemplateThemePreset>[0];
  displaySettings?: {
    showHeaderWidget: boolean;
    showChart: boolean;
    chartType: "line" | "bar";
    chartColor: string;
  };
  showMarketSettings?: boolean;
  showGoldSettings?: boolean;
};

type PreviewStyle = CSSProperties & {
  "--color-primary": string;
  "--color-card": string;
  "--color-text": string;
  "--color-accent": string;
  "--color-surface": string;
  "--color-muted": string;
  "--color-border": string;
};

const colorFields = [
  { name: "theme_primary", label: "رنگ اصلی", usage: "دکمه، لینک و مرز فعال", key: "primary" },
  { name: "theme_background", label: "رنگ پس‌زمینه", usage: "پس‌زمینه کل صفحه", key: "background" },
  { name: "theme_text", label: "رنگ متن", usage: "عناوین و متن اصلی", key: "text" },
  { name: "theme_accent", label: "رنگ تاکیدی", usage: "برچسب و جزئیات برجسته", key: "accent" },
  { name: "theme_card", label: "رنگ کارت", usage: "هدر، فوتر و کارت‌ها", key: "card" },
  { name: "theme_surface", label: "سطح دوم", usage: "فیلدها، منوهای بازشونده و بخش‌های داخلی", key: "surface" },
  { name: "theme_muted", label: "متن کم‌رنگ", usage: "توضیحات، زیرعنوان و داده‌های ثانویه", key: "muted" },
  { name: "theme_border", label: "رنگ مرز", usage: "کارت، جدول، فیلد و جداکننده‌ها", key: "border" },
] as const;

const availableCurrencies = [
  { id: "USD", label: "دلار آمریکا" },
  { id: "EUR", label: "یورو" },
  { id: "AED", label: "درهم امارات" },
  { id: "TRY", label: "لیر ترکیه" },
  { id: "CNY", label: "یوان چین" },
  { id: "GBP", label: "پوند انگلیس" },
  { id: "XAU", label: "انس جهانی طلا" },
  { id: "18K", label: "طلای ۱۸ عیار" },
  { id: "BUBBLE", label: "حباب بازار" },
  { id: "BTC", label: "بیت‌کوین" },
  { id: "USDT", label: "تتر" },
  { id: "ETH", label: "اتریوم" },
];

export default function ThemeSettingsFields({
  defaultValue = DEFAULT_THEME_SETTINGS,
  defaultCurrencies = ["USD", "EUR", "AED", "TRY", "CNY"],
  defaultMarketOverrides = {},
  templateId = "luxury",
  displaySettings = {
    showHeaderWidget: true,
    showChart: true,
    chartType: "line",
    chartColor: "#d4af37",
  },
  showMarketSettings = true,
  showGoldSettings = false,
}: Props) {
  const [theme, setTheme] = useState(() =>
    resolveThemeSettings(templateId, defaultValue),
  );
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(null);
  const [clearImage, setClearImage] = useState(false);
  const [bgUploadPercent, setBgUploadPercent] = useState(0);
  const [currencies, setCurrencies] = useState<string[]>(defaultCurrencies);
  
  const imageUrl = clearImage ? null : selectedImageUrl ?? theme.bgImageUrl;
  const previewStyle: PreviewStyle = {
    "--color-primary": theme.primary,
    "--color-card": theme.card,
    "--color-text": theme.text,
    "--color-accent": theme.accent,
    "--color-surface": theme.surface,
    "--color-muted": theme.muted,
    "--color-border": theme.border,
    backgroundColor: theme.background,
    color: theme.text,
    ...(imageUrl ? { backgroundImage: `linear-gradient(rgba(0,0,0,${theme.bgOpacity / 100}), rgba(0,0,0,${theme.bgOpacity / 100})), url("${imageUrl}")`, backgroundPosition: "center", backgroundSize: "cover" } : {}),
  };

  const toggleCurrency = (id: string) => {
    setCurrencies(prev => prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]);
  };

  return (
    <section className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 sm:p-5">
      <h3 className="mb-4 text-sm font-semibold text-[#e2c16d]">تنظیمات پوسته و نمودار فروشگاه</h3>
      <div className="grid gap-5 md:grid-cols-[1fr_1fr]">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-black/15 p-3">
            <div>
              <p className="text-xs font-medium text-[#e5e0d4]">
                {theme.paletteMode === "preset" ? "رنگ‌های پیش‌فرض قالب" : "رنگ‌های اختصاصی فروشگاه"}
              </p>
              <p className="mt-1 text-[11px] text-[#8f8c81]">
                تغییر هر رنگ آن را به حالت اختصاصی تبدیل می‌کند.
              </p>
            </div>
            <button
              className="rounded-lg border border-[#d6ad56]/25 px-3 py-2 text-xs text-[#e2c16d] hover:bg-[#d6ad56]/10"
              onClick={() => setTheme({
                ...getTemplateThemePreset(templateId),
                bgImageUrl: theme.bgImageUrl,
                bgOpacity: theme.bgOpacity,
                glassEffect: theme.glassEffect,
                copy: theme.copy,
              })}
              type="button"
            >
              ریست رنگ‌ها به قالب
            </button>
          </div>
          <input name="theme_palette_mode" type="hidden" value={theme.paletteMode} />
          <input name="theme_use_template_palette" type="hidden" value={theme.paletteMode === "preset" ? "1" : "0"} />
          {colorFields.map(({ name, label, usage, key }) => (
            <label className="flex items-center justify-between gap-4 text-sm text-[#c5c1b6]" key={name}>
              <span>
                <span className="block">{label}</span>
                <span className="mt-0.5 block text-[11px] text-[#77766e]">{usage}</span>
              </span>
              <span className="flex items-center gap-2" dir="ltr">
                <input aria-label={label} className="h-10 w-14 cursor-pointer rounded-lg border border-white/10 bg-transparent p-1" name={name}                 onChange={(event) => setTheme((current) => ({ ...current, paletteMode: "custom", useTemplatePalette: false, [key]: event.target.value }))} type="color" value={theme[key]} />
                <span className="w-16 font-mono text-xs">{theme[key]}</span>
              </span>
            </label>
          ))}
          <label className="block pt-2 text-sm text-[#c5c1b6]">
            تصویر پس‌زمینه
            <input accept="image/jpeg,image/png,image/webp,image/avif" className="mt-2 block w-full text-xs text-[#aaa79b] file:ml-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-[#eee]" name="theme_bg_image" onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setSelectedImageUrl(URL.createObjectURL(file));
              setClearImage(false);
              setBgUploadPercent(1);
              const result = await uploadImageDirect(file, "products", setBgUploadPercent);
              if (result.url) setTheme((current) => ({ ...current, bgImageUrl: result.url }));
            }} type="file" />
            {bgUploadPercent > 0 ? <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full bg-[#d6ad56]" style={{width:`${bgUploadPercent}%`}} /></div> : null}
            <input name="theme_bg_image_url" type="hidden" value={theme.bgImageUrl ?? ""} />
          </label>
          <label className="flex items-center gap-2 text-xs text-[#c5c1b6]">
            <input
              checked={clearImage}
              name="theme_bg_image_clear"
              onChange={(event) => setClearImage(event.target.checked)}
              type="checkbox"
            />
            حذف تصویر پس‌زمینه
          </label>
          <label className="block text-sm text-[#c5c1b6]">
            تیرگی تصویر پس‌زمینه: {theme.bgOpacity}٪
            <input
              className="mt-2 w-full accent-[#d6ad56]"
              max={100}
              min={0}
              name="theme_bg_opacity"
              onChange={(event) =>
                setTheme((current) => ({
                  ...current,
                  bgOpacity: Number(event.target.value),
                }))
              }
              type="range"
              value={theme.bgOpacity}
            />
          </label>
          <label className="block text-sm text-[#c5c1b6]">
            افکت شیشه‌ای کارت‌ها
            <select
              className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#10100f] px-3 text-sm text-[#f5f2e9]"
              name="theme_glass_effect"
              onChange={(event) =>
                setTheme((current) => ({
                  ...current,
                  glassEffect: event.target.value as ThemeSettings["glassEffect"],
                }))
              }
              value={theme.glassEffect}
            >
              <option value="none">بدون افکت شیشه‌ای</option>
              <option value="subtle">شیشه‌ای ملایم</option>
              <option value="strong">شیشه‌ای سه‌بعدی و درخشان</option>
            </select>
          </label>
          
          {showMarketSettings ? <div className="border-t border-white/10 pt-4 mt-4 space-y-3">
            <h4 className="text-sm font-semibold text-[#e2c16d]">تنظیمات نمایش قیمت‌ها</h4>
            <label className="flex items-center gap-2 text-sm text-[#c5c1b6]">
              <input name="show_header_widget" type="checkbox" defaultChecked={displaySettings.showHeaderWidget} /> نمایش نوار قیمت بالای سایت
            </label>
            {showGoldSettings ? <><label className="flex items-center gap-2 text-sm text-[#c5c1b6]">
              <input name="show_chart" type="checkbox" defaultChecked={displaySettings.showChart} /> نمایش نمودار قیمت‌ها
            </label>
            <label className="block text-sm text-[#c5c1b6]">
              نوع نمودار
              <select name="chart_type" defaultValue={displaySettings.chartType} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#10100f] px-3 text-sm text-[#f5f2e9]">
                <option value="line">خطی (Line)</option>
                <option value="bar">میله‌ای (Bar)</option>
              </select>
            </label>
            <label className="flex items-center justify-between gap-4 text-sm text-[#c5c1b6]">
              <span>رنگ نمودار</span>
              <input name="chart_color" type="color" defaultValue={displaySettings.chartColor} className="h-10 w-14 cursor-pointer rounded-lg border border-white/10 bg-transparent p-1" />
            </label></> : null}
          </div> : null}
        </div>

        <div className="space-y-3">
          <div className="border rounded-xl border-white/[0.08] p-4">
            <h4 className="mb-3 text-sm font-semibold text-[#e2c16d]">ارزها و دارایی‌های قابل نمایش</h4>
            <div className="grid grid-cols-2 gap-2">
              {availableCurrencies
                .filter((c) => !["XAU", "18K", "BUBBLE"].includes(c.id) || showGoldSettings)
                .map((c) => (
                <label key={c.id} className="flex items-center gap-2 text-xs text-[#c5c1b6]">
                  <input type="checkbox" checked={currencies.includes(c.id)} onChange={() => toggleCurrency(c.id)} />
                  {c.label}
                </label>
              ))}
            </div>
            <input type="hidden" name="enabled_currencies" value={JSON.stringify(currencies)} />
            <p className="mt-4 text-xs font-medium text-[#e2c16d]">
              قیمت دستی فروشگاه (اختیاری)
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {["USD", "EUR", "AED", "TRY", "CNY", ...(showGoldSettings ? ["XAU", "18K"] : [])].map(
                (key) => (
                  <label className="text-[11px] text-[#aaa79b]" key={key}>
                    {key}
                    <input
                      className="mt-1 h-9 w-full rounded-lg border border-white/10 bg-[#10100f] px-2"
                      inputMode="decimal"
                      min="0"
                      name={`market_override_${key}`}
                      defaultValue={defaultMarketOverrides[key] ?? ""}
                      placeholder="خالی = خودکار"
                      step="any"
                      type="number"
                    />
                  </label>
                ),
              )}
            </div>
          </div>

          <fieldset className="rounded-xl border border-white/[0.08] p-4">
            <legend className="px-2 text-sm font-semibold text-[#e2c16d]">
              متن‌های نمایشی فروشگاه
            </legend>
            <p className="mb-4 text-xs leading-5 text-[#8f8c81]">
              هر فیلد خالی، متن پیش‌فرض مناسب نوع کسب‌وکار را نمایش می‌دهد.
              تغییرات فقط برای همین فروشگاه اعمال می‌شود.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {STOREFRONT_COPY_FIELDS.map((field) => (
                <label
                  className={`text-xs text-[#c5c1b6] ${
                    field.key.endsWith("Description") ? "sm:col-span-2" : ""
                  }`}
                  key={field.key}
                >
                  {field.label}
                  {field.key.endsWith("Description") ? (
                    <textarea
                      className="mt-2 min-h-20 w-full rounded-lg border border-white/10 bg-[#10100f] p-3 text-sm text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60"
                      defaultValue={defaultValue.copy[field.key] ?? ""}
                      maxLength={1000}
                      name={`copy_${field.key}`}
                      rows={3}
                    />
                  ) : (
                    <input
                      className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#10100f] px-3 text-sm text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60"
                      defaultValue={defaultValue.copy[field.key] ?? ""}
                      maxLength={1000}
                      name={`copy_${field.key}`}
                    />
                  )}
                </label>
              ))}
            </div>
          </fieldset>

          <div
            aria-label="پیش‌نمایش پوسته"
            className={`template-preview template-${templateId} glass-card glass-${theme.glassEffect} min-h-52 rounded-xl border border-[var(--color-border)] p-4`}
            dir="rtl"
            style={previewStyle}
          >
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <span className="text-xs font-medium text-[var(--color-primary)]">هدر فروشگاه</span>
              <span className="rounded-lg bg-[var(--color-primary)] px-2 py-1 text-[10px] text-[var(--color-bg)]">دکمه</span>
            </div>
            <div className="mt-3 rounded-lg bg-[var(--color-surface)] p-3">
              <p className="text-xs font-medium text-[var(--color-accent)]">برچسب تاکیدی</p>
              <h4 className="mt-1 text-lg font-semibold text-[var(--color-text)]">پیش‌نمایش محصول</h4>
              <p className="mt-2 text-xs leading-5 text-[var(--color-muted)]">متن توضیحی کمتر برجسته برای نمایش دقیق رنگ‌های انتخاب‌شده.</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
