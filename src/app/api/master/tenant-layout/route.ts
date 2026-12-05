import { getSuperAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import { AiGatewayError } from "@/lib/ai-gateway";
import { generateForSection } from "@/lib/ai-sections";
import {
  DEFAULT_MENU_SETTINGS,
  MENU_ITEM_IDS,
  MENU_ITEM_LABELS,
  parseMenuSettings,
  type MenuItemId,
} from "@/lib/tenant-menu";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TEMPLATE_IDS = ["luxury", "minimal", "classic", "medical", "tourism", "corporate"] as const;
type TemplateId = (typeof TEMPLATE_IDS)[number];

type LayoutPatch = {
  reply: string;
  display: {
    templateId?: TemplateId;
    heroTitle?: string;
    heroSubtitle?: string;
    description?: string;
  };
  menu: { order?: MenuItemId[]; hidden?: MenuItemId[]; labels?: Record<string, string> };
  changes: string[];
};

/**
 * دستیار چیدمان و نمایش فروشگاه برای پنل مرکزی.
 * ورودی: درخواست فارسی مدیر + وضعیت فعلی فروشگاه.
 * خروجی: پیشنهاد معتبر برای منو (ترتیب، پنهان‌سازی، برچسب) و نمایش (قالب، متن‌ها).
 * این مسیر چیزی را ذخیره نمی‌کند؛ ذخیره با تایید مدیر انجام می‌شود.
 */
export async function POST(request: Request) {
  try {
    await getSuperAdminContext();
    const body = (await request.json()) as { tenantId?: unknown; instruction?: unknown };
    const tenantId = typeof body.tenantId === "string" ? body.tenantId.trim() : "";
    const instruction = typeof body.instruction === "string" ? body.instruction.trim() : "";
    if (!tenantId) return Response.json({ error: "شناسه فروشگاه الزامی است." }, { status: 400 });
    if (!instruction || instruction.length > 1500) {
      return Response.json({ error: "درخواست باید بین ۱ تا ۱۵۰۰ کاراکتر باشد." }, { status: 400 });
    }

    const result = await db.execute({
      sql: `SELECT name, business_type, template_id, hero_title, hero_subtitle,
                   description, enabled_modules, theme_settings, menu_settings
            FROM tenants WHERE id = ? LIMIT 1`,
      args: [tenantId],
    });
    const row = result.rows[0];
    if (!row) return Response.json({ error: "فروشگاه پیدا نشد." }, { status: 404 });

    const menu = parseMenuSettings(row.menu_settings ?? null);
    const modules = row.enabled_modules == null ? "[]" : String(row.enabled_modules);
    const theme = row.theme_settings == null ? "{}" : String(row.theme_settings);

    const system = [
      "تو مشاور چیدمان و تجربهٔ کاربری فروشگاه‌های اینترنتی فارسی هستی.",
      "فقط یک شیء JSON برگردان و هیچ متن اضافه‌ای بیرون JSON ننویس.",
      "ساختار خروجی:",
      '{"reply":"یک یا دو جملهٔ کوتاه فارسی دربارهٔ دلیل پیشنهاد","display":{"templateId":"luxury|minimal|classic|medical|tourism|corporate (اختیاری)","heroTitle":"...","heroSubtitle":"...","description":"..."},"menu":{"order":["products","articles","reels","wishlist","custom-order","contact","cart"],"hidden":["..."],"labels":{"articles":"مقاله‌ها"}}}',
      "قواعد:",
      "- order فقط می‌تواند از همین هفت شناسه باشد و همهٔ هفت مورد را داشته باشد (ترتیب مطلوب را بده).",
      "- hidden فقط شناسه‌هایی که مدیر بخواهد پنهان شود.",
      "- labels فقط برای تغییر نام آیتم‌های منو؛ حداکثر ۲۴ کاراکتر.",
      "- فقط فیلدهایی را برگردان که واقعاً پیشنهاد تغییر دارند؛ بقیه را حذف کن.",
      "- قالب و متن‌ها باید با نوع کسب‌وکار بخواند و ادعای غیرواقعی نداشته باشد.",
    ].join("\n");

    const context = [
      `نام فروشگاه: ${String(row.name)}`,
      `نوع کسب‌وکار: ${row.business_type == null ? "نامشخص" : String(row.business_type)}`,
      `قالب فعلی: ${String(row.template_id ?? "luxury")}`,
      `عنوان فعلی ویترین: ${String(row.hero_title ?? "")}`,
      `زیرعنوان فعلی: ${String(row.hero_subtitle ?? "")}`,
      `توضیحات فعلی: ${String(row.description ?? "").slice(0, 800)}`,
      `ماژول‌های فعال: ${modules}`,
      `چیدمان منوی فعلی: ${JSON.stringify(menu)}`,
      `رنگ‌های فعلی: ${theme.slice(0, 600)}`,
      `درخواست مدیر: ${instruction}`,
    ].join("\n");

    const generated = await generateForSection(tenantId, "theme", [
      { role: "system", content: system },
      { role: "user", content: context },
    ], { temperature: 0.5, maxTokens: 900 });

    const parsed = parseLayoutReply(generated.content);
    if (!parsed) {
      return Response.json(
        { error: "پاسخ دستیار قابل خواندن نبود؛ دوباره تلاش کنید." },
        { status: 502 },
      );
    }

    const patch = normalizePatch(parsed, menu);
    return Response.json(
      { ...patch, provider: generated.provider, model: generated.model },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof AiGatewayError) {
      return Response.json({ error: error.message, code: error.code }, { status: 400 });
    }
    console.error("Tenant layout assistant failed", error);
    return Response.json({ error: "دستیار چیدمان پاسخ نداد." }, { status: 500 });
  }
}

function parseLayoutReply(content: string): Record<string, unknown> | null {
  const start = content.indexOf("{");
  const end = content.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const value: unknown = JSON.parse(content.slice(start, end + 1));
    return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function normalizePatch(raw: Record<string, unknown>, current: ReturnType<typeof parseMenuSettings>): LayoutPatch {
  const changes: string[] = [];
  const displayRaw = (raw.display ?? {}) as Record<string, unknown>;
  const menuRaw = (raw.menu ?? {}) as Record<string, unknown>;

  const display: LayoutPatch["display"] = {};
  if (typeof displayRaw.templateId === "string" && TEMPLATE_IDS.includes(displayRaw.templateId as TemplateId)) {
    display.templateId = displayRaw.templateId as TemplateId;
    changes.push(`قالب به «${display.templateId}» تغییر می‌کند.`);
  }
  const text = (value: unknown, max: number) =>
    typeof value === "string" && value.trim() ? value.trim().slice(0, max) : "";
  const heroTitle = text(displayRaw.heroTitle, 200);
  if (heroTitle) {
    display.heroTitle = heroTitle;
    changes.push(`عنوان ویترین: «${heroTitle}»`);
  }
  const heroSubtitle = text(displayRaw.heroSubtitle, 1000);
  if (heroSubtitle) {
    display.heroSubtitle = heroSubtitle;
    changes.push("زیرعنوان ویترین به‌روز می‌شود.");
  }
  const description = text(displayRaw.description, 5000);
  if (description) {
    display.description = description;
    changes.push("توضیحات فروشگاه به‌روز می‌شود.");
  }

  const menu: LayoutPatch["menu"] = {};
  const orderRaw = Array.isArray(menuRaw.order) ? menuRaw.order : [];
  const order = orderRaw.filter((id): id is MenuItemId => MENU_ITEM_IDS.includes(id as MenuItemId));
  if (order.length) {
    const unique = [...new Set(order)];
    for (const id of MENU_ITEM_IDS) if (!unique.includes(id)) unique.push(id);
    const changed = unique.join("|") !== current.order.join("|");
    if (changed) {
      menu.order = unique;
      changes.push(`ترتیب منو: ${unique.map((id) => MENU_ITEM_LABELS[id]).join(" › ")}`);
    }
  }

  const hiddenRaw = Array.isArray(menuRaw.hidden) ? menuRaw.hidden : [];
  const hidden = [...new Set(hiddenRaw.filter((id): id is MenuItemId => MENU_ITEM_IDS.includes(id as MenuItemId)))];
  if (hidden.length && hidden.join("|") !== current.hidden.join("|")) {
    menu.hidden = hidden;
    changes.push(`آیتم‌های پنهان: ${hidden.map((id) => MENU_ITEM_LABELS[id]).join("، ")}`);
  }

  const labelsRaw = (menuRaw.labels ?? {}) as Record<string, unknown>;
  const labels: Record<string, string> = {};
  for (const [key, value] of Object.entries(labelsRaw)) {
    if (!MENU_ITEM_IDS.includes(key as MenuItemId) || typeof value !== "string") continue;
    const label = value.trim().slice(0, 24);
    if (label && label !== MENU_ITEM_LABELS[key as MenuItemId]) {
      labels[key] = label;
      changes.push(`برچسب «${MENU_ITEM_LABELS[key as MenuItemId]}» به «${label}» تغییر می‌کند.`);
    }
  }
  if (Object.keys(labels).length) menu.labels = labels;

  const reply =
    typeof raw.reply === "string" && raw.reply.trim()
      ? raw.reply.trim().slice(0, 600)
      : "پیشنهاد چیدمان آماده است.";

  return { reply, display, menu, changes };
}

export const EMPTY_LAYOUT_MENU = DEFAULT_MENU_SETTINGS;
