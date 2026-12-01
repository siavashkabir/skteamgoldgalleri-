import { notFound } from "next/navigation";
import { getTenantAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import { saveReelSettings } from "../actions";

export default async function ReelSettingsPage() {
  const context = await getTenantAdminContext();
  if (context.role !== "super_admin" && !context.enabledModules.includes("reels")) notFound();
  const result = await db.execute({
    sql: "SELECT * FROM reel_settings WHERE tenant_id = ?",
    args: [context.tenantId],
  });
  const row = result.rows[0];
  const value = (name: string, fallback: string) =>
    row?.[name] == null ? fallback : String(row[name]);
  const checked = (name: string) => row ? Number(row[name]) === 1 : name !== "allow_download";
  return (
    <section>
      <div className="mb-6">
        <h1 className="text-2xl font-semibold sm:text-3xl">تنظیمات ریلز</h1>
        <p className="mt-2 text-sm text-[#969387]">ظاهر و قوانین نمایش ریلزهای فروشگاه</p>
      </div>
      <form action={saveReelSettings} className="grid gap-5 rounded-2xl border border-white/[0.08] bg-[#171716] p-5 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm text-[#c5c1b6]">
          <input defaultChecked={checked("show_logo")} name="show_logo" type="checkbox" /> نمایش لوگو روی ویدیو
        </label>
        <label className="text-sm text-[#c5c1b6]">
          محل لوگو
          <select className="mt-2 block w-full rounded-xl border border-white/10 bg-[#10100f] px-3 py-3" defaultValue={value("logo_position","top-right")} name="logo_position">
            <option value="top-left">بالا چپ</option>
            <option value="top-right">بالا راست</option>
            <option value="bottom-left">پایین چپ</option>
            <option value="bottom-right">پایین راست</option>
          </select>
        </label>
        <label className="text-sm text-[#c5c1b6]">
          اندازه لوگو: {value("logo_size","96")} پیکسل
          <input className="mt-2 w-full" defaultValue={value("logo_size","96")} max="180" min="40" name="logo_size" type="range" />
        </label>
        <label className="text-sm text-[#c5c1b6]">
          شفافیت لوگو: {value("logo_opacity","90")}٪
          <input className="mt-2 w-full" defaultValue={value("logo_opacity","90")} max="100" min="10" name="logo_opacity" type="range" />
        </label>
        <label className="flex items-center gap-2 text-sm text-[#c5c1b6]">
          <input defaultChecked={checked("show_preroll")} name="show_preroll" type="checkbox" /> تبلیغ آغازین (Pre-roll)
        </label>
        <label className="flex items-center gap-2 text-sm text-[#c5c1b6]">
          <input defaultChecked={checked("show_postroll")} name="show_postroll" type="checkbox" /> تبلیغ پایانی (Post-roll)
        </label>
        <label className="flex items-center gap-2 text-sm text-[#c5c1b6]">
          <input defaultChecked={checked("allow_download")} name="allow_download" type="checkbox" /> اجازه دانلود ویدیو برای کاربران
        </label>
        <label className="text-sm text-[#c5c1b6]">
          حداکثر طول مجاز
          <select className="mt-2 block w-full rounded-xl border border-white/10 bg-[#10100f] px-3 py-3" defaultValue={value("max_duration","60")} name="max_duration">
            <option value="30">۳۰ ثانیه</option>
            <option value="60">۶۰ ثانیه</option>
            <option value="180">۳ دقیقه</option>
          </select>
        </label>
        <fieldset className="rounded-xl border border-white/[0.08] p-4 sm:col-span-2">
          <legend className="px-2 text-sm font-medium">تنظیمات متن اصلی</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs text-[#c5c1b6]">فونت
              <select className="mt-2 block w-full rounded-lg border border-white/10 bg-[#10100f] px-2 py-2" defaultValue={value("text_font","Vazirmatn, Arial")} name="text_font">
                <option value="Vazirmatn, Arial">Vazirmatn</option><option value="Tahoma, Arial">Tahoma</option><option value="Arial, sans-serif">Arial</option>
              </select>
            </label>
            <label className="text-xs text-[#c5c1b6]">سایز
              <input className="mt-2 w-full rounded-lg border border-white/10 bg-[#10100f] px-2 py-2" defaultValue={value("text_size","42")} max="72" min="24" name="text_size" type="number" />
            </label>
            <label className="text-xs text-[#c5c1b6]">رنگ
              <input className="mt-2 h-10 w-full" defaultValue={value("text_color","#ffffff")} name="text_color" type="color" />
            </label>
          </div>
        </fieldset>
        <fieldset className="rounded-xl border border-white/[0.08] p-4 sm:col-span-2">
          <legend className="px-2 text-sm font-medium">تنظیمات زیرنویس</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs text-[#c5c1b6]">فونت
              <select className="mt-2 block w-full rounded-lg border border-white/10 bg-[#10100f] px-2 py-2" defaultValue={value("subtitle_font","Vazirmatn, Arial")} name="subtitle_font">
                <option value="Vazirmatn, Arial">Vazirmatn</option><option value="Tahoma, Arial">Tahoma</option><option value="Arial, sans-serif">Arial</option>
              </select>
            </label>
            <label className="text-xs text-[#c5c1b6]">سایز
              <input className="mt-2 w-full rounded-lg border border-white/10 bg-[#10100f] px-2 py-2" defaultValue={value("subtitle_size","34")} max="56" min="20" name="subtitle_size" type="number" />
            </label>
            <label className="text-xs text-[#c5c1b6]">رنگ
              <input className="mt-2 h-10 w-full" defaultValue={value("subtitle_color","#ffffff")} name="subtitle_color" type="color" />
            </label>
          </div>
        </fieldset>
        <button className="rounded-xl bg-[#d6ad56] px-5 py-3 text-sm font-semibold text-[#151514] sm:col-span-2 sm:justify-self-end" type="submit">ذخیره تنظیمات ریلز</button>
      </form>
    </section>
  );
}
