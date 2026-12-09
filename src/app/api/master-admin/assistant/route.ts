import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { getSuperAdminContext } from "@/lib/admin-context";
import { scrubModelIdentity, withAiIdentity } from "@/lib/ai-identity";
import {
  AiGatewayError,
  generateWithPlatformFallback,
  type ChatContentPart,
  type ChatMessage,
} from "@/lib/ai-gateway";
import { db } from "@/lib/db";
import { DEFAULT_TENANT_ID } from "@/lib/storefront-types";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { getTenantSiteUrl } from "@/lib/tenant-domain";
import {
  captureSiteScreenshot,
  readSiteScreenshotSettings,
} from "@/lib/site-screenshot";
import {
  assertStorefrontLayoutPatch,
  DEFAULT_THEME_SETTINGS,
  mergeStorefrontLayout,
  parseThemeSettings,
  STOREFRONT_COPY_FIELDS,
} from "@/lib/theme-settings";
import {
  getMasterAiSettings,
  MASTER_AI_SETTINGS_KEY,
  parseMasterAiSettings,
  type MasterAiCapability,
} from "@/lib/master-ai-settings";
import {
  appendMasterAiMessages,
  loadMasterAiTopics,
  normalizeTopicScope,
  parseStoredTopics,
  saveMasterAiTopics,
} from "@/lib/master-ai-topics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const templates = new Set([
  "luxury",
  "minimal",
  "classic",
  "medical",
  "tourism",
  "corporate",
]);
const templateLabels: Record<string, string> = {
  luxury: "لوکس",
  minimal: "مینیمال",
  classic: "کلاسیک",
  medical: "پزشکی و درمانی",
  tourism: "گردشگری",
  corporate: "شرکتی",
};
const capabilityLabels: Record<MasterAiCapability, string> = {
  tenant_settings: "اطلاعات پایه و تنظیمات نمایش فروشگاه",
  storefront_copy: "متن‌ها و عنوان‌های ویترین و منو",
  theme: "رنگ‌ها، پوسته، چیدمان صفحه و منوهای فروشگاه",
  categories: "دسته‌بندی‌ها و موضوعات فروشگاه",
  products: "اطلاعات متنی، قیمت و دسته محصول",
  content_media: "تولید متن مقاله، ریلز، توضیح محصول و پاسخ نوبت‌دهی، و تحلیل پیوست تصویری",
  articles: "ساخت مقالهٔ کامل و جای‌گذاری آن در بخش مقالات سایت",
};
const undoKeyPrefix = "master_ai_undo_";
const mediaTypes = new Map<string, { extension: string; maxBytes: number }>([
  ["image/jpeg", { extension: "jpg", maxBytes: 10 * 1024 * 1024 }],
  ["image/png", { extension: "png", maxBytes: 10 * 1024 * 1024 }],
  ["image/webp", { extension: "webp", maxBytes: 10 * 1024 * 1024 }],
  ["image/avif", { extension: "avif", maxBytes: 10 * 1024 * 1024 }],
  ["video/mp4", { extension: "mp4", maxBytes: 40 * 1024 * 1024 }],
  ["video/webm", { extension: "webm", maxBytes: 40 * 1024 * 1024 }],
  ["video/quicktime", { extension: "mov", maxBytes: 40 * 1024 * 1024 }],
  ["audio/mpeg", { extension: "mp3", maxBytes: 25 * 1024 * 1024 }],
  ["audio/mp4", { extension: "m4a", maxBytes: 25 * 1024 * 1024 }],
  ["audio/wav", { extension: "wav", maxBytes: 25 * 1024 * 1024 }],
  ["audio/ogg", { extension: "ogg", maxBytes: 25 * 1024 * 1024 }],
  ["audio/webm", { extension: "webm", maxBytes: 25 * 1024 * 1024 }],
]);

export async function GET(request: Request) {
  try {
    const admin = await getSuperAdminContext();
    const url = new URL(request.url);
    if (url.searchParams.get("topics") === "1") {
      const scope = normalizeTopicScope(url.searchParams.get("scope"));
      const topics = await loadMasterAiTopics(admin.userId, scope);
      return Response.json({ topics });
    }
    const tenantId = readId(url.searchParams.get("tenantId"));
    if (!tenantId || !(await readTenant(tenantId))) {
      return Response.json({ undoAvailable: false });
    }
    const result = await db.execute({
      sql: "SELECT value FROM platform_settings WHERE key = ? LIMIT 1",
      args: [`${undoKeyPrefix}${tenantId}`],
    });
    return Response.json({ undoAvailable: typeof result.rows[0]?.value === "string" });
  } catch (error) {
    console.error("Master Admin assistant status failed", error);
    return Response.json({ error: "دسترسی به دستیار مستر مجاز نیست." }, { status: 403 });
  }
}

async function uploadMasterAiMedia(tenantId: string, userId: string, file: File) {
  const media = mediaTypes.get(file.type);
  if (!media) {
    return Response.json({ error: "این قالب فایل پشتیبانی نمی‌شود." }, { status: 415 });
  }
  if (file.size < 1 || file.size > media.maxBytes) {
    return Response.json({ error: "حجم فایل از سقف مجاز این قالب بیشتر است." }, { status: 413 });
  }
  const supabase = await getSupabaseAdminClient();
  const bucketName = "custom-orders";
  const bucketResult = await supabase.storage.getBucket(bucketName);
  const bucket = bucketResult.data;
  if (bucketResult.error || !bucket || bucket.public) {
    return Response.json({ error: "فضای ذخیره‌سازی خصوصی در دسترس یا پیکربندی امن ندارد." }, { status: 503 });
  }
  if (bucket.file_size_limit && file.size > bucket.file_size_limit) {
    return Response.json({ error: "حجم فایل از سقف پیکربندی‌شده فضای ذخیره‌سازی بیشتر است." }, { status: 413 });
  }
  if (bucket.allowed_mime_types?.length && !bucket.allowed_mime_types.includes(file.type)) {
    return Response.json({ error: "این قالب فایل در تنظیمات فضای ذخیره‌سازی مجاز نیست." }, { status: 415 });
  }
  const safeName = file.name.replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 140) || "media";
  const path = `${tenantId}/master-ai/${userId}/${randomUUID()}.${media.extension}`;
  const uploaded = await supabase.storage.from(bucketName).upload(path, file, {
    contentType: file.type,
    cacheControl: "3600",
    upsert: false,
  });
  if (uploaded.error) {
    console.error("Master AI media upload failed", uploaded.error.message);
    return Response.json({ error: "بارگذاری فایل انجام نشد." }, { status: 502 });
  }
  const signed = await supabase.storage.from(bucketName).createSignedUrl(path, 3600);
  if (signed.error || !signed.data?.signedUrl) {
    await supabase.storage.from(bucketName).remove([path]);
    return Response.json({ error: "ساخت پیوند امن فایل انجام نشد." }, { status: 502 });
  }
  return Response.json({ attachment: { path, url: signed.data.signedUrl, name: safeName, contentType: file.type, size: file.size } });
}

async function storeMasterAiImage({
  scope,
  userId,
  bytes,
  contentType,
  name,
}: {
  scope: string;
  userId: string;
  bytes: Uint8Array;
  contentType: string;
  name: string;
}): Promise<MasterMediaAttachment & { url: string }> {
  if (bytes.byteLength < 1 || bytes.byteLength > 10 * 1024 * 1024) {
    throw new Error("حجم عکس سایت از سقف مجاز بیشتر است.");
  }
  const supabase = await getSupabaseAdminClient();
  const extension =
    contentType === "image/webp" ? "webp" : contentType === "image/jpeg" ? "jpg" : "png";
  const path = `${scope}/master-ai/${userId}/${randomUUID()}.${extension}`;
  const data = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  const uploaded = await supabase.storage.from("custom-orders").upload(path, data, {
    contentType,
    cacheControl: "3600",
    upsert: false,
  });
  if (uploaded.error) {
    throw new Error("ذخیرهٔ عکس سایت در فضای ذخیره‌سازی انجام نشد.");
  }
  const signed = await supabase.storage.from("custom-orders").createSignedUrl(path, 3600);
  if (signed.error || !signed.data?.signedUrl) {
    await supabase.storage.from("custom-orders").remove([path]);
    throw new Error("ساخت پیوند امن عکس سایت انجام نشد.");
  }
  return {
    path,
    url: signed.data.signedUrl,
    name,
    contentType,
    size: bytes.byteLength,
  };
}

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) {
      return Response.json({ error: "درخواست بین‌دامنه‌ای مجاز نیست." }, { status: 403 });
    }
    const admin = await getSuperAdminContext();
    if (request.headers.get("content-type")?.includes("multipart/form-data")) {
      const formData = await request.formData();
      if (formData.get("action") !== "upload_media") {
        return Response.json({ error: "عملیات بارگذاری معتبر نیست." }, { status: 400 });
      }
      const target = readId(formData.get("tenantId"));
      const general = target === "general";
      const file = formData.get("file");
      if (!target || (!general && !(await readTenant(target)))) {
        return Response.json({ error: "فروشگاه هدف معتبر نیست." }, { status: 404 });
      }
      if (!(file instanceof File) || file.size === 0) {
        return Response.json({ error: "فایل رسانه انتخاب نشده است." }, { status: 400 });
      }
      return await uploadMasterAiMedia(target, admin.userId, file);
    }
    const body = (await request.json()) as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action : "chat";

    if (action === "topics_save") {
      const scope = normalizeTopicScope(body.scope);
      const topics = parseStoredTopics(body.topics);
      await saveMasterAiTopics(admin.userId, scope, topics);
      return Response.json({ success: true });
    }

    if (action === "save_instructions") {
      const settings = parseMasterAiSettings(body.settings);
      const result = await db.execute({
        sql: "SELECT value FROM platform_settings WHERE key = ? LIMIT 1",
        args: [MASTER_AI_SETTINGS_KEY],
      });
      const existing = parseMasterAiSettings(result.rows[0]?.value);
      const incoming = body.settings as Record<string, unknown>;
      if (
        !incoming ||
        typeof incoming !== "object" ||
        typeof incoming.instructions !== "string" ||
        incoming.instructions.length > 8000
      ) {
        return Response.json({ error: "دستورهای دستیار معتبر نیستند." }, { status: 400 });
      }
      await db.execute({
        sql: `INSERT INTO platform_settings (key, value) VALUES (?, ?)
              ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        args: [
          MASTER_AI_SETTINGS_KEY,
          JSON.stringify({ ...existing, ...settings }),
        ],
      });
      revalidatePath("/master-admin");
      return Response.json({ success: true });
    }

    if (action === "apply") {
      const tenantId = readId(body.tenantId);
      if (!tenantId) {
        return Response.json({ error: "ابتدا یک فروشگاه را انتخاب کنید." }, { status: 400 });
      }
      const proposal = body.proposal;
      const settings = await getMasterAiSettings();
      if (!settings.enabled) {
        return Response.json({ error: "دستیار هوشمند مستر ادمین غیرفعال است." }, { status: 403 });
      }
      try {
        assertAllowedCapabilities(proposal, settings.capabilities);
      } catch (error) {
        return Response.json(
          { error: error instanceof Error ? error.message : "حوزه این تغییر برای دستیار مجاز نیست." },
          { status: 403 },
        );
      }
      const tenant = await readTenant(tenantId);
      if (!tenant) return Response.json({ error: "فروشگاه پیدا نشد." }, { status: 404 });
      let summary: string[];
      try {
        summary = await applyProposal(tenantId, proposal);
      } catch (applyError) {
        // دلیل واقعی رد شدن پیش‌نویس به مدیر نشان داده می‌شود، نه پیام عمومی
        // «امکان‌پذیر نیست» که علت خطا را پنهان می‌کرد.
        console.error("Master AI apply failed", applyError);
        return Response.json(
          {
            error:
              applyError instanceof Error
                ? applyError.message
                : "اعمال تغییرها ناموفق بود.",
            code: "APPLY_FAILED",
          },
          { status: 400 },
        );
      }
      revalidatePath("/master-admin");
      revalidatePath("/[tenant_slug]", "page");
      revalidatePath("/admin/products");
      revalidatePath("/admin/categories");
      console.info("Master AI applied approved changes", {
        userId: admin.userId,
        tenantId,
        summary,
      });
      return Response.json({ success: true, summary });
    }

    if (action === "undo") {
      const tenantId = readId(body.tenantId);
      if (!tenantId || !(await readTenant(tenantId))) {
        return Response.json({ error: "فروشگاه هدف معتبر نیست." }, { status: 404 });
      }
      let summary: string[];
      try {
        summary = await rollbackLastChange(tenantId);
      } catch (undoError) {
        console.error("Master AI undo failed", undoError);
        return Response.json(
          {
            error:
              undoError instanceof Error ? undoError.message : "بازگردانی تغییرها انجام نشد.",
            code: "UNDO_FAILED",
          },
          { status: 400 },
        );
      }
      revalidatePath("/master-admin");
      revalidatePath("/[tenant_slug]", "page");
      revalidatePath("/admin/products");
      revalidatePath("/admin/categories");
      console.info("Master AI reverted its last approved changes", {
        userId: admin.userId,
        tenantId,
        summary,
      });
      return Response.json({ success: true, summary });
    }

    if (action === "preview") {
      const tenantId = readId(body.tenantId);
      if (!tenantId) {
        return Response.json({ error: "ابتدا یک فروشگاه را انتخاب کنید." }, { status: 400 });
      }
      const proposal = body.proposal;
      const settings = await getMasterAiSettings();
      if (!settings.enabled) {
        return Response.json({ error: "دستیار هوشمند مستر ادمین غیرفعال است." }, { status: 403 });
      }
      try {
        assertAllowedCapabilities(proposal, settings.capabilities);
      } catch (error) {
        return Response.json(
          { error: error instanceof Error ? error.message : "حوزه این تغییر برای دستیار مجاز نیست." },
          { status: 403 },
        );
      }
      const tenant = await readTenant(tenantId);
      if (!tenant) return Response.json({ error: "فروشگاه پیدا نشد." }, { status: 404 });
      let overrides: Record<string, unknown>;
      try {
        overrides = computePreviewOverrides(tenant, proposal);
      } catch (error) {
        return Response.json(
          { error: error instanceof Error ? error.message : "پیش‌نویس برای پیش‌نمایش معتبر نیست." },
          { status: 400 },
        );
      }
      if (!Object.keys(overrides).length) {
        // پیش‌نویس فقط مقاله دارد؛ پیش‌نمایش، خود متن مقاله است نه تغییر ظاهر سایت.
        const articlePreview = readArticlePreview(proposal);
        if (!articlePreview.length) {
          return Response.json({ error: "این پیش‌نویس چیزی برای پیش‌نمایش ندارد." }, { status: 400 });
        }
        return Response.json({ success: true, articlePreview });
      }
      const token = randomUUID();
      const expiresAt = Date.now() + 30 * 60 * 1000;
      await db.execute({
        sql: `INSERT INTO platform_settings (key, value) VALUES (?, ?)
              ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
        args: [
          `preview_${token}`,
          JSON.stringify({ tenantId, expiresAt, overrides }),
        ],
      });
      const slug = tenantId.toLowerCase() === DEFAULT_TENANT_ID ? "default" : tenantId;
      const previewUrl = `/${encodeURIComponent(slug)}?preview=${encodeURIComponent(token)}`;
      console.info("Master AI created preview", { userId: admin.userId, tenantId, token });
      return Response.json({ success: true, previewToken: token, previewUrl, expiresAt });
    }

    if (action === "capture_site") {
      const tenantId = readId(body.tenantId);
      if (!tenantId) {
        return Response.json(
          { error: "برای دیدن سایت، اول فروشگاه هدف را انتخاب کن." },
          { status: 400 },
        );
      }
      const tenant = await readTenant(tenantId);
      if (!tenant) return Response.json({ error: "فروشگاه پیدا نشد." }, { status: 404 });
      const screenshotSettings = await readSiteScreenshotSettings();
      if (!screenshotSettings.token || !screenshotSettings.accountId) {
        return Response.json(
          { error: "تنظیم «دیدن ظاهر سایت» در پنل مرکزی ذخیره نشده است." },
          { status: 400 },
        );
      }
      const siteUrl = getTenantSiteUrl({
        id: tenantId,
        domain: tenant.domain,
        defaultTenantId: DEFAULT_TENANT_ID,
        defaultStoreSlug: "default",
      });
      const absoluteUrl = siteUrl.startsWith("http")
        ? siteUrl
        : new URL(siteUrl, request.url).toString();
      const attachments: Array<MasterMediaAttachment & { url: string }> = [];
      try {
        for (const viewport of ["desktop", "mobile"] as const) {
          const shot = await captureSiteScreenshot({
            url: absoluteUrl,
            viewport,
            token: screenshotSettings.token,
            accountId: screenshotSettings.accountId,
          });
          attachments.push(
            await storeMasterAiImage({
              scope: tenantId,
              userId: admin.userId,
              bytes: shot.bytes,
              contentType: shot.contentType,
              name: `site-${viewport}.png`,
            }),
          );
        }
      } catch (error) {
        return Response.json(
          {
            error:
              error instanceof Error ? error.message : "گرفتن عکس از سایت انجام نشد.",
          },
          { status: 502 },
        );
      }
      console.info("Master AI captured site screenshots", {
        userId: admin.userId,
        tenantId,
      });
      return Response.json({ success: true, url: absoluteUrl, attachments });
    }

    if (action !== "chat") {
      return Response.json({ error: "عملیات دستیار معتبر نیست." }, { status: 400 });
    }

    const settings = await getMasterAiSettings();
    if (!settings.enabled) {
      return Response.json({ error: "دستیار هوشمند مستر ادمین غیرفعال است." }, { status: 403 });
    }
    const messages = readMessages(body.messages);
    if (!messages) {
      return Response.json({ error: "پیام‌های گفتگو معتبر نیستند." }, { status: 400 });
    }
    const tenantId = readId(body.tenantId);
    const tenant = tenantId ? await readTenant(tenantId) : null;
    if (tenantId && !tenant) {
      return Response.json({ error: "فروشگاه انتخاب‌شده پیدا نشد." }, { status: 404 });
    }

    const currentProposal = body.currentProposal;
    if (currentProposal !== undefined && currentProposal !== null) {
      try {
        assertAllowedCapabilities(currentProposal, settings.capabilities);
      } catch (error) {
        return Response.json(
          { error: error instanceof Error ? error.message : "پیش‌نویس فعلی معتبر نیست." },
          { status: 400 },
        );
      }
      // متن کامل یک مقاله به‌تنهایی می‌تواند چند ده هزار نویسه باشد؛ سقف قبلی
      // اجازهٔ ویرایش مقاله را از دستیار می‌گرفت.
      if (JSON.stringify(currentProposal).length > 60000) {
        return Response.json({ error: "پیش‌نویس برای اصلاح بیش از حد بزرگ است." }, { status: 400 });
      }
    }

    const system: ChatMessage = {
      role: "system",
      content: buildSystemPrompt(settings, tenant, currentProposal),
    };
    const aiMessages = await toAiMessages(messages, tenantId, admin.userId);
    const purpose = messages.some((message) => message.attachments?.some((item) => item.contentType.startsWith("image/")))
      ? "media"
      : "chat";
    const result = await generateWithPlatformFallback([system, ...aiMessages], {
      temperature: settings.temperature,
      maxTokens: settings.maxTokens,
      purpose,
      model: settings.model || undefined,
      timeoutMs: 45000,
    });
    let parsed = parseAssistantResponse(result.content);
    let provider = result.provider;
    let modelName = result.model;
    // اگر مقالهٔ پیشنهادی نویسهٔ چینی/کره‌ای/ژاپنی/روسی داشت، یک بار خودکار
    // اصلاح می‌شود تا مدیر مجبور نباشد آن واژه را دستی پیدا کند.
    const scriptIssues = readProposalArticleIssues(parsed.proposal);
    if (scriptIssues.length) {
      try {
        const repaired = await generateWithPlatformFallback(
          [
            system,
            ...aiMessages,
            { role: "assistant", content: result.content.slice(0, 12000) },
            {
              role: "user",
              content: `پیش‌نویس مقاله نویسهٔ غیرفارسی دارد: ${scriptIssues.join("، ")}. همان واژه‌ها را با واژهٔ درست فارسی جایگزین کن، متن کامل اصلاح‌شده را با همان ساختار در proposal.articles برگردان و هیچ نویسهٔ چینی، کره‌ای، ژاپنی یا روسی در متن نماند.`,
            },
          ],
          {
            temperature: settings.temperature,
            maxTokens: settings.maxTokens,
            purpose: "chat",
            model: settings.model || undefined,
            timeoutMs: 45000,
          },
        );
        const repairedParsed = parseAssistantResponse(repaired.content);
        if (repairedParsed.proposal && !readProposalArticleIssues(repairedParsed.proposal).length) {
          parsed = repairedParsed;
          provider = repaired.provider;
          modelName = repaired.model;
        }
      } catch (repairError) {
        console.warn("Master AI article script repair failed", repairError);
      }
    }
    // اگر اصلاح مدل واژهٔ خراب را برنداشت، همان واژه از نسخهٔ پیش‌نویس پاک می‌شود
    // تا «تأیید و اعمال» با خطای مبهم شکست نخورد. مدیر در پیام خبردار می‌شود.
    const leftoverIssues = readProposalArticleIssues(parsed.proposal);
    if (leftoverIssues.length) {
      parsed.proposal = stripArticleIssues(parsed.proposal) as object;
    }
    const remainingIssues = readProposalArticleIssues(parsed.proposal);
    const replyText = scrubModelIdentity(
      leftoverIssues.length
        ? `${parsed.message}\n\nواژهٔ نامعتبر «${leftoverIssues.join("، ")}» خودکار از متن مقاله حذف شد؛ جمله را یک بار ببین.`
        : remainingIssues.length
          ? `${parsed.message}\n\nهشدار: نویسهٔ غیرفارسی «${remainingIssues.join("، ")}» در متن مقاله مانده است.`
          : parsed.message,
      settings.assistantName,
    );
    const topicId = readId(body.topicId);
    const topicScope = normalizeTopicScope(body.scope);
    if (topicId) {
      try {
        await appendMasterAiMessages(admin.userId, topicScope, topicId, [
          { role: "user", content: messages[messages.length - 1]?.content ?? "" },
          { role: "assistant", content: replyText },
        ]);
      } catch (persistError) {
        console.warn("Master AI topic persistence failed", persistError);
      }
    }
    return Response.json({
      message: replyText,
      proposal: tenant ? parsed.proposal : null,
      scriptIssues: remainingIssues,
      provider,
      model: modelName,
    });
  } catch (error) {
    if (error instanceof AiGatewayError) {
      return Response.json({ error: error.message, code: error.code }, { status: 503 });
    }
    const digest = String((error as { digest?: unknown } | null)?.digest ?? "");
    if (digest === "NEXT_NOT_FOUND" || digest.startsWith("NEXT_REDIRECT")) {
      // notFound/redirect در دستیار یعنی نشست مدیر معتبر نیست یا منقضی شده است؛
      // پیش از این چنین حالتی به‌صورت خطای عمومی «عدم دسترسی» نشان داده می‌شد.
      return Response.json(
        {
          error: "نشست مدیریتی معتبر نیست یا منقضی شده. یک بار از حساب خارج و دوباره وارد شو و همان درخواست را تکرار کن.",
          code: "AUTH",
        },
        { status: 401 },
      );
    }
    console.error("Master Admin assistant failed", error);
    return Response.json({ error: "پاسخ‌گویی دستیار مستر فعلاً امکان‌پذیر نیست." }, { status: 500 });
  }
}

function buildSystemPrompt(
  settings: Awaited<ReturnType<typeof getMasterAiSettings>>,
  tenant: Awaited<ReturnType<typeof readTenant>>,
  currentProposal?: unknown,
) {
  const capabilities = settings.capabilities.map((item) => capabilityLabels[item]);
  const tenantContext = tenant
    ? `\nاطلاعات عمومی فروشگاه هدف (فقط همین فروشگاه):\n${JSON.stringify(tenant, null, 2)}`
    : "\nدر حال حاضر فروشگاه هدفی انتخاب نشده؛ فقط راهنمایی کلی بده و هیچ تغییر پیشنهادی برنگردان.";
  const copyKeys = STOREFRONT_COPY_FIELDS.map((field) => field.key).join("، ");
  const copyLabels = STOREFRONT_COPY_FIELDS.map(
    (field) => `${field.key} = ${field.label}`,
  ).join(" | ");
  return withAiIdentity([
    `نام تو: ${settings.assistantName}.`,
    `شخصیت و لحن: ${settings.personality}`,
    `شرح وظایف ثابت مدیر: ${settings.instructions}`,
    "تو دستیار مدیریتی داده‌محور هستی، نه دستیار برنامه‌نویسی. هرگز کد، SQL، HTML، اسکریپت یا تغییر فایل تولید/اجرا نکن.",
    tenant
      ? "وقتی فروشگاه هدف انتخاب شده، به داده‌های همین فروشگاه (نام، دامنه، محصولات، دسته‌بندی‌ها، پوسته، چیدمان و ماژول‌ها) دسترسی کامل داری و هرگز نگو به فروشگاه یا اطلاعات آن دسترسی نداری. مرورگر تعاملی نداری، اما با دکمهٔ «دیدن سایت» عکس دسکتاپ و موبایل از صفحهٔ زندهٔ همین فروشگاه به پیام پیوست می‌شود؛ همان عکس‌ها را بخوان و ظاهر را دقیق تحلیل کن. اگر عکسی پیوست نشده، از مدیر بخواه «دیدن سایت» را بزند یا اسکرین‌شات بفرستد. برای اصلاح چیدمان از theme.layout استفاده کن."
      : "فروشگاه هدف انتخاب نشده است؛ اگر کاربر درباره یک فروشگاه یا سایت خاص می‌پرسد، از او بخواه ابتدا همان فروشگاه را از فهرست انتخاب کند و ادعا نکن اطلاعات فروشگاه‌ها را داری.",
    "اگر شکایت کاربر درباره به‌هم‌ریختگی نسخه موبایل، اندازه‌ها، منو یا ترتیب بخش‌ها بود، به‌جای پاسخ فنی، راه‌حل‌های مجاز چیدمان را پیشنهاد کن: theme.layout.mobileMenuStyle=«list» و mobileMenuColumns=۱ برای منوی تک‌ستونی، theme.layout.nav.mobileMenu=«always» برای نمایش همیشگی منوی همبرگری، headerDensity=«compact» برای هدر جمع‌وجورتر، heroSize برای کوچک‌کردن متن هیرو، و sectionOrder برای جابه‌جایی یا hiddenSections برای پنهان‌کردن بخش‌های شلوغ. محدودیت‌های واقعی (مثل تغییر CSS یا عرض قالب) را صریح بگو و از مدیر اسکرین‌شات موبایل بخواه.",
    `حوزه‌های مجاز: ${capabilities.join("، ") || "هیچ‌کدام"}. خارج از این حوزه‌ها فقط توضیح بده و عملیات پیشنهاد نکن.`, `قالب‌های سایت فقط و فقط یکی از این شناسه‌ها هستند: ${Object.entries(templateLabels).map(([id, label]) => `${id} (${label})`).join("، ")}. هرگز نام قالب دیگری نساز و اگر قالب دلخواه در این فهرست نیست، همان نزدیک‌ترین قالب موجود را با توضیح پیشنهاد بده.`,
    "اگر فروشگاه هدف انتخاب شده است، تو به نام، توضیحات، متن‌های ویترین، رنگ و پوسته، چیدمان، منوها، دسته‌بندی‌ها، محصولات و مقالات همین فروشگاه دسترسی داری و تغییر آن‌ها را پیشنهاد می‌دهی. هرگز نگو «دسترسی ندارم» یا «نمی‌توانم»؛ تنها محدودیت واقعی‌ات دیدن ظاهر زندهٔ سایت است. اگر ابزاری نداری، صریح بگو کدام راه جایگزین هست، نه اینکه دسترسی را انکار کنی.",
    `کلیدهای مجاز متن سایت (theme.copy) فقط این‌ها هستند: ${copyKeys}.`,
    `راهنمای کلیدهای متن: ${copyLabels}.`,
    "در برچسب منو و متن‌های سایت می‌توانی ایموجی مناسب (مثل 🛍️ ✨ 📞 🎁 ⭐) را در ابتدا یا انتهای متن بگذاری؛ اما برچسب منو حداکثر ۲۴ نویسه باشد، بدون HTML و بدون خط جدید. برای هر بخش سایت که متنش بین کلیدهای بالا نیست، بگو از بخش تنظیمات همان صفحه ویرایش شود.",
    "اگر کاربر گفت مقاله بساز و در سایت بگذارد، مقالهٔ کامل فارسی (عنوان، متن ساختاریافته با تیترها، نتیجه‌گیری) بنویس و آن را در فیلد articles همین پیش‌نویس برگردان تا مدیر پیش‌نمایش ببیند و با تأیید خودش در بخش مقالات سایت ذخیره/منتشر شود. هیچ‌گاه نگو ابزار جای‌گذاری مقاله را نداری و هیچ‌گاه مقاله را فقط در چت رها نکن.",
    "تو متن پیش‌نویس را خودت ویرایش می‌کنی. اگر مدیر گفت واژه‌ای غلط است، نویسهٔ چینی/کره‌ای/ژاپنی/روسی در متن هست یا کلمه‌ای را عوض کن، همان واژه را در متن مقالهٔ پیش‌نویس جست‌وجو کن، واژهٔ درست فارسی را جای آن بگذار و کل متن اصلاح‌شده را در articles برگردان. هرگز نگو «چینی نمی‌دانم»، «نمی‌توانم پیدا کنم» یا «قدرت ویرایش ندارم»؛ ویرایش متن مقاله کار توست و پیش‌نمایش دوباره ساخته می‌شود.",
    "مقاله‌های ذخیره‌شدهٔ همین فروشگاه با id، عنوان و متن در اطلاعات فروشگاه آمده‌اند. برای اصلاح مقاله‌ای که قبلاً ذخیره شده، همان id را در آیتم articles بگذار و متن کامل اصلاح‌شده را بده تا همان مقاله به‌روز شود و نسخهٔ تکراری ساخته نشود. برای مقالهٔ تازه id را نگذار.",
    "متن مقاله فقط فارسی، انگلیسی، عدد و نشانه‌های سجاوندی داشته باشد. هر نویسهٔ چینی، کره‌ای، ژاپنی یا روسی اشتباه است و پیش از تحویل باید با واژهٔ درست عوض شود.",
    "برای ریلز، توضیح محصول، پاسخ منشی یا متن نوبت‌دهی که جایگاه ذخیره در پیش‌نویس ندارد، متن آمادهٔ انتشار را در همان پیام بنویس و بگو در کدام بخش پنل فروشگاه می‌تواند ذخیره شود؛ دربارهٔ مقاله هرگز این کار را نکن و همیشه از articles استفاده کن.",
    "هیچ تغییری بدون پیش‌نمایش و تأیید نهایی مدیر اعمال نمی‌شود؛ اگر مدیر پیش‌نمایش را ندیده، اول پیش‌نمایش را پیشنهاد کن. اگر مدیر تصویر یا اسکرین‌شات فرستاد، آن را تحلیل کن و دقیقاً بگو کدام کلید متن، رنگ یا بخش چیدمان مسئول آن ظاهر است.",
    "هر درخواست تغییردهنده را ابتدا به صورت پیش‌نویس ارائه کن. هیچ تغییری را خودت ذخیره نکن. برای داده‌های نامعلوم سؤال بپرس؛ قیمت، موجودی، مشخصات، اطلاعات مالک یا اطلاعات حقوقی را حدس نزن.",
    "پاسخ را فقط به صورت JSON معتبر با دو کلید برگردان: {\"message\": رشته فارسی, \"proposal\": object یا null}. اگر پیش‌نویس قبلی وجود ندارد و کاربر فقط سؤال دارد، proposal را null بگذار.",
    "اگر پیش‌نویس فعلی ارائه شده و کاربر می‌خواهد آن را اصلاح کند، نسخهٔ کاملِ به‌روزشده را در proposal برگردان؛ تغییرهای قبلی را که کاربر نخواسته عوض شوند حفظ کن. اگر پاسخ تازه proposal ندارد، پیش‌نویس قبلی باید در رابط باقی بماند. پیش‌نویس موجود هنوز اعمال یا ذخیره نشده است.",
    "proposal فقط می‌تواند این شکل را داشته باشد: {\"tenant\": {\"name\"?, \"description\"?, \"heroTitle\"?, \"heroSubtitle\"?, \"businessType\"?, \"templateId\"?, \"theme\": {\"primary\"?, \"background\"?, \"text\"?, \"accent\"?, \"card\"?, \"surface\"?, \"muted\"?, \"border\"?, \"bgOpacity\"?, \"glassEffect\"?, \"copy\": {کلید متن: مقدار}, \"layout\": {\"headerDensity\"?: \"comfortable\"|\"compact\", \"headerSticky\"?: boolean, \"menuAlign\"?: \"start\"|\"center\"|\"end\", \"mobileMenuStyle\"?: \"grid\"|\"list\", \"mobileMenuColumns\"?: 1|2, \"heroAlign\"?: \"start\"|\"center\"|\"end\", \"heroSize\"?: \"sm\"|\"md\"|\"lg\", \"sectionOrder\"?: [\"hero\"|\"trust\"|\"goldPrices\"|\"products\"|\"gallery\"|\"booking\"|\"quality\"], \"nav\"?: {\"mobileMenu\"?: \"auto\"|\"always\"|\"never\", \"items\"?: [{\"id\"?: \"categories\"|\"products\"|\"articles\"|\"reels\"|\"wishlist\"|\"customOrder\"|\"contact\"|\"cart\", \"label\"?: متن حداکثر ۲۴ نویسه یا null, \"visible\"?: boolean}], \"order\"?: [همان شناسه‌های منو]}, \"hiddenSections\"?: [همان بخش‌ها]}}}, \"categories\": [{\"operation\":\"create\"|\"rename\", \"id\"?, \"name\": رشته, \"parentId\"?}], \"products\": [{\"operation\":\"create\"|\"update\", \"id\"?, \"name\"?, \"description\"?, \"price\"?, \"categoryId\"?, \"isVisible\"?}], \"articles\": [{\"operation\"?: \"create\"|\"update\", \"id\"?: شناسهٔ مقالهٔ ذخیره‌شده, \"title\": رشته, \"content\": رشته (متن کامل مقاله), \"slug\"?: رشته, \"isPublished\"?: boolean, \"coverImage\"?: رشته}]}. هیچ فیلد دیگری نساز.",
    "برای تغییر رنگ پوسته، کدهای هگز را مستقیماً در فیلدهای theme (primary, background, text, accent, card, surface, muted, border) قرار بده؛ سامانه به‌طور خودکار پوسته را از حالت پیش‌فرض قالب به حالت اختصاصی تبدیل می‌کند. برای تغییر ساختار و چیدمان صفحه (ترتیب بخش‌ها، پنهان‌کردن بخش، سبک و ترتیب منوی همبرگری، تراز و اندازهٔ متن هیرو) فقط و فقط از فیلد theme.layout با همان مقادیر مجاز همان شکل استفاده کن. برای بازچینش، فهرست کامل sectionOrder را به ترتیب دلخواه بده. هرگز CSS، HTML، کلاس، فایل، کامپوننت یا کد نساز و ساختاری خارج از این فیلدها پیشنهاد نکن؛ چیدمان بخش‌های دیگر سایت خودکار حفظ می‌شود.",
    "برای منوهای سایت (نام آیتم‌ها مثل «مقالات» یا «ریلز»، ترتیب، پنهان‌کردن و دکمهٔ منوی همبرگری) فقط از theme.layout.nav استفاده کن: تغییر نام با {\"items\":[{\"id\":\"articles\",\"label\":\"بلاگ\"}]}، پنهان‌کردن با {\"items\":[{\"id\":\"reels\",\"visible\":false}]}، بازگرداندن نام پیش‌فرض با \"label\":null، ترتیب دلخواه با {\"order\":[...]} و روشن‌کردن دایمی منوی همبرگری با {\"mobileMenu\":\"always\"} (حذف آن با \"never\"). آیتمی که ماژولش در فروشگاه فعال نیست نمایش داده نمی‌شود و آیتمی خارج از این فهرست مجاز وجود ندارد؛ پس چیزی خارج از آن پیشنهاد نکن.",
    "برای ساخت محصول جدید، نام و قیمت باید صریحاً معلوم باشد؛ اگر قیمت معلوم نیست پیشنهاد نده و سؤال کن. محصول جدید به‌طور پیش‌فرض پنهان می‌ماند تا مدیر تصمیم بگیرد نمایش داده شود.",
    "هرگز عملیات حذف، انتشار مقاله/ریلز، تغییر دامنه، مالک، اشتراک، KYC، کلیدهای AI یا داده‌های سفارش/مشتری پیشنهاد نکن. در درخواست ایجاد فروشگاه، کاربر را به فرم «افزودن فروشگاه» راهنمایی کن؛ داده‌های احراز هویت را از مدل درخواست نکن.",
    "کلید، شخصیت و پرامپت دستیار مستر مستقل از AI و پرامپت هر فروشگاه است. از ai_config، ai_custom_prompt، ai_providers یا تاریخچه مشتریان استفاده نکن.",
    tenantContext,
    currentProposal !== undefined && currentProposal !== null
      ? `\nپیش‌نویس جاری و اعمال‌نشده برای اصلاح:\n${JSON.stringify(currentProposal)}`
      : "",
  ].join("\n"));
}

async function readTenant(tenantId: string) {
  const result = await db.execute({
    sql: `SELECT id, name, domain, business_type, template_id, description,
                 hero_title, hero_subtitle, theme_settings, enabled_modules
          FROM tenants WHERE id = ? LIMIT 1`,
    args: [tenantId],
  });
  const row = result.rows[0];
  if (!row) return null;
  const categories = await db.execute({
    sql: `SELECT id, name, parent_id           FROM categories
          WHERE tenant_id = ? ORDER BY name LIMIT 24`,
    args: [tenantId],
  });
  const products = await db.execute({
    sql: `SELECT id, name, description, price, category_id, is_visible
          FROM products WHERE tenant_id = ? ORDER BY rowid DESC LIMIT 10`,
    args: [tenantId],
  });
  const articles = await db.execute({
    sql: `SELECT id, title, slug, content, is_published
          FROM articles WHERE tenant_id = ? ORDER BY updated_at DESC LIMIT 6`,
    args: [tenantId],
  });
  let enabledModules: unknown = [];
  try {
    enabledModules = JSON.parse(String(row.enabled_modules ?? "[]"));
  } catch {
    enabledModules = [];
  }
  return {
    id: String(row.id),
    name: String(row.name ?? ""),
    domain: row.domain == null ? null : String(row.domain),
    businessType: row.business_type == null ? "" : String(row.business_type),
    templateId: String(row.template_id ?? "luxury"),
    description: row.description == null ? "" : String(row.description),
    heroTitle: row.hero_title == null ? "" : String(row.hero_title),
    heroSubtitle: row.hero_subtitle == null ? "" : String(row.hero_subtitle),
    themeSettings: safeJson(row.theme_settings),
    enabledModules,
    categories: categories.rows.map((item) => ({
      id: String(item.id),
      name: String(item.name),
      parentId: item.parent_id == null ? null : String(item.parent_id),
    })),
    products: products.rows.map((item) => ({
      id: String(item.id),
      name: String(item.name),
      description:
        item.description == null
          ? ""
          : String(item.description).slice(0, 200),
      price: item.price == null ? null : Number(item.price),
      categoryId: item.category_id == null ? null : String(item.category_id),
      isVisible: Number(item.is_visible) === 1,
    })),
    // متن مقاله‌های ذخیره‌شده هم در اختیار دستیار است تا بتواند واژهٔ غلط را
    // در همان مقاله پیدا و اصلاح کند، نه اینکه بگوید امکان ویرایش ندارد.
    articles: articles.rows.map((item) => ({
      id: String(item.id),
      title: String(item.title ?? ""),
      slug: String(item.slug ?? ""),
      isPublished: Number(item.is_published) === 1,
      content: String(item.content ?? "").slice(0, 6000),
    })),
  };
}

function safeJson(value: unknown) {
  try {
    return JSON.parse(typeof value === "string" ? value : "{}");
  } catch {
    return {};
  }
}

type MasterMediaAttachment = {
  path: string;
  name: string;
  contentType: string;
  size: number;
};
type MasterChatMessage = ChatMessage & { content: string; attachments?: MasterMediaAttachment[] };

function readMessages(value: unknown): MasterChatMessage[] | null {
  if (!Array.isArray(value) || value.length < 1 || value.length > 24) return null;
  const messages: MasterChatMessage[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const record = item as Record<string, unknown>;
    const role = record.role;
    const content = record.content;
    let attachments: MasterMediaAttachment[] | undefined;
    if (record.attachments !== undefined) {
      if (!Array.isArray(record.attachments) || record.attachments.length > 4) return null;
      attachments = [];
      for (const raw of record.attachments) {
        if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
        const attachment = raw as Record<string, unknown>;
        const path = typeof attachment.path === "string" ? attachment.path : "";
        const name = typeof attachment.name === "string" ? attachment.name.trim() : "";
        const contentType = typeof attachment.contentType === "string" ? attachment.contentType : "";
        const size = Number(attachment.size);
        const config = mediaTypes.get(contentType);
        if (!path || path.length > 500 || !name || name.length > 160 || !config || !Number.isInteger(size) || size < 1 || size > config.maxBytes) return null;
        attachments.push({ path, name, contentType, size });
      }
    }
    if (
      (role !== "user" && role !== "assistant") ||
      typeof content !== "string" ||
      (!content.trim() && !attachments?.length) ||
      content.length > 8000
    ) return null;
    messages.push({ role, content: content.trim(), ...(attachments?.length ? { attachments } : {}) });
  }
  if (messages[messages.length - 1]?.role !== "user") return null;
  return messages;
}

async function toAiMessages(
  messages: MasterChatMessage[],
  tenantId: string | null,
  userId: string,
): Promise<ChatMessage[]> {
  const supabase = await getSupabaseAdminClient();
  const output: ChatMessage[] = [];
  for (const message of messages) {
    const attachments = message.attachments ?? [];
    if (!attachments.length) {
      output.push({ role: message.role, content: message.content });
      continue;
    }
    // پیوست در گفتگوی عمومی هم مجاز است؛ فایل‌های آن در پوشهٔ «general» می‌مانند.
    const scope = tenantId ?? "general";
    const parts: ChatContentPart[] = [{ type: "text", text: message.content || "لطفاً فایل پیوست را بررسی کن." }];
    for (const attachment of attachments) {
      const prefix = `${scope}/master-ai/${userId}/`;
      if (!attachment.path.startsWith(prefix) || attachment.path.includes("..")) {
        throw new Error("فایل پیوست‌شده متعلق به گفتگو یا فروشگاه هدف نیست.");
      }
      const signed = await supabase.storage.from("custom-orders").createSignedUrl(attachment.path, 3600);
      if (signed.error || !signed.data?.signedUrl) {
        throw new Error("دسترسی امن به فایل پیوست‌شده در حال حاضر ممکن نیست.");
      }
      if (attachment.contentType.startsWith("image/")) {
        parts.push({ type: "image_url", image_url: { url: signed.data.signedUrl } });
      } else {
        parts.push({
          type: "text",
          text: `فایل ${attachment.name} (${attachment.contentType}, ${(attachment.size / 1024 / 1024).toFixed(1)} MB) پیوست شده است. محتوای باینری این فایل صوتی/ویدیویی به مدل چت ارسال نشده؛ ادعای بررسی محتوای آن نکن.`,
        });
      }
    }
    output.push({ role: message.role, content: parts });
  }
  return output;
}

/**
 * پاسخ مدل باید JSON باشد، اما مدل‌های ضعیف گاهی متن یا code fence اضافه
 * می‌کنند. پیش از این regex حریص کل متن را به‌عنوان یک JSON می‌گرفت و با شکست
 * تجزیه، همهٔ متن خام به کاربر نشان داده می‌شد. این نسخه همهٔ آبجکت‌های متوازن
 * را امتحان می‌کند و فقط آن‌هایی را می‌پذیرد که کلید message دارند.
 */
function extractJsonObjects(content: string): string[] {
  const found: string[] = [];
  for (let start = 0; start < content.length; start += 1) {
    if (content[start] !== "{") continue;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let index = start; index < content.length; index += 1) {
      const char = content[index];
      if (inString) {
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === '"') inString = false;
        continue;
      }
      if (char === '"') inString = true;
      else if (char === "{") depth += 1;
      else if (char === "}") {
        depth -= 1;
        if (depth === 0) {
          found.push(content.slice(start, index + 1));
          start = index;
          break;
        }
      }
    }
  }
  return found;
}

function parseAssistantResponse(content: string) {
  const cleaned = content.replace(/```[a-zA-Z]*\s*/g, "").replace(/```/g, "").trim();
  const candidates = extractJsonObjects(cleaned).sort((left, right) => right.length - left.length);
  for (const candidate of candidates) {
    try {
      const value = JSON.parse(candidate) as Record<string, unknown>;
      if (!value || typeof value !== "object" || Array.isArray(value)) continue;
      if (typeof value.message !== "string" && value.proposal === undefined) continue;
      return {
        message:
          typeof value.message === "string" && value.message.trim()
            ? value.message.trim().slice(0, 8000)
            : "پاسخ آماده شد.",
        proposal:
          value.proposal && typeof value.proposal === "object" && !Array.isArray(value.proposal)
            ? value.proposal
            : null,
      };
    } catch {
      continue;
    }
  }
  return { message: cleaned.slice(0, 8000), proposal: null };
}

function computePreviewOverrides(
  tenant: Awaited<ReturnType<typeof readTenant>>,
  proposal: unknown,
): Record<string, unknown> {
  if (!proposal || typeof proposal !== "object" || Array.isArray(proposal)) {
    throw new Error("پیش‌نویس تغییر معتبر نیست.");
  }
  const p = proposal as Record<string, unknown>;
  const tenantChanges =
    p.tenant && typeof p.tenant === "object" && !Array.isArray(p.tenant)
      ? (p.tenant as Record<string, unknown>)
      : null;
  if (!tenantChanges) {
    // پیش‌نویس مقاله‌ای ممکن است هیچ تغییر فروشگاهی نداشته باشد.
    return {};
  }
  const oldTheme = parseThemeSettings(tenant?.themeSettings ?? DEFAULT_THEME_SETTINGS);
  const overrides: Record<string, unknown> = {};
  if (typeof tenantChanges.name === "string") overrides.name = tenantChanges.name.trim();
  if (typeof tenantChanges.description === "string") overrides.description = tenantChanges.description.trim();
  if (tenantChanges.heroTitle !== undefined) overrides.heroTitle = tenantChanges.heroTitle;
  if (tenantChanges.heroSubtitle !== undefined) overrides.heroSubtitle = tenantChanges.heroSubtitle;
  if (typeof tenantChanges.businessType === "string" || tenantChanges.businessType === null) {
    overrides.businessType = tenantChanges.businessType;
  }
  if (typeof tenantChanges.templateId === "string") overrides.templateId = tenantChanges.templateId;
  if (
    tenantChanges.theme &&
    typeof tenantChanges.theme === "object" &&
    !Array.isArray(tenantChanges.theme)
  ) {
    const themePatch = tenantChanges.theme as Record<string, unknown>;
    const next = { ...oldTheme, ...themePatch } as Record<string, unknown>;
    if (themePatch.layout !== undefined) {
      next.layout = mergeStorefrontLayout(
        oldTheme.layout,
        assertStorefrontLayoutPatch(themePatch.layout),
      );
    }
    if (themePatch.copy !== undefined) {
      if (!themePatch.copy || typeof themePatch.copy !== "object" || Array.isArray(themePatch.copy)) {
        throw new Error("متن‌های پوسته معتبر نیستند.");
      }
      const copyPatch = themePatch.copy as Record<string, unknown>;
      next.copy = { ...oldTheme.copy, ...copyPatch };
    }
    const colorKeys = ["primary", "background", "text", "accent", "card", "surface", "muted", "border"];
    if (colorKeys.some((key) => themePatch[key] !== undefined)) {
      next.paletteMode = "custom";
      next.useTemplatePalette = false;
    }
    overrides.theme = parseThemeSettings(next);
  }
  return overrides;
}

function readId(value: unknown) {
  return typeof value === "string" && value.length <= 100 ? value.trim() : "";
}

function assertAllowedCapabilities(value: unknown, capabilities: MasterAiCapability[]) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("پیش‌نویس تغییر معتبر نیست.");
  }
  const proposal = value as Record<string, unknown>;
  rejectUnknownKeys(proposal, new Set(["tenant", "categories", "products", "articles"]));
  const allowed = new Set(capabilities);
  if (proposal.categories !== undefined && !allowed.has("categories")) {
    throw new Error("دسترسی به دسته‌بندی‌ها در تنظیمات دستیار خاموش است.");
  }
  if (proposal.products !== undefined && !allowed.has("products")) {
    throw new Error("دسترسی به محصولات در تنظیمات دستیار خاموش است.");
  }
  if (proposal.articles !== undefined && !allowed.has("articles")) {
    throw new Error("دسترسی به مقالات سایت در تنظیمات دستیار خاموش است.");
  }
  if (proposal.tenant !== undefined) {
    if (!proposal.tenant || typeof proposal.tenant !== "object" || Array.isArray(proposal.tenant)) {
      throw new Error("پیش‌نویس تنظیمات فروشگاه معتبر نیست.");
    }
    const changes = proposal.tenant as Record<string, unknown>;
    const keys = Object.keys(changes).filter((key) => key !== "theme");
    if (keys.length && !allowed.has("tenant_settings")) {
      throw new Error("دسترسی به اطلاعات پایه فروشگاه در تنظیمات دستیار خاموش است.");
    }
    if (changes.theme !== undefined) {
      if (!changes.theme || typeof changes.theme !== "object" || Array.isArray(changes.theme)) {
        throw new Error("پیش‌نویس پوسته معتبر نیست.");
      }
      const theme = changes.theme as Record<string, unknown>;
      if (Object.keys(theme).some((key) => key !== "copy") && !allowed.has("theme")) {
        throw new Error("دسترسی به رنگ و پوسته در تنظیمات دستیار خاموش است.");
      }
      if (theme.copy !== undefined && !allowed.has("storefront_copy")) {
        throw new Error("دسترسی به متن‌های ویترین در تنظیمات دستیار خاموش است.");
      }
    }
  }
}

async function applyProposal(tenantId: string, value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("پیش‌نویس تغییر معتبر نیست.");
  }
  const proposal = value as Record<string, unknown>;
  // فیلد اضافی مدل نباید کل اعمال را با خطای مبهم خراب کند؛ فقط بخش‌های شناخته‌شده اعمال می‌شوند.
  const before = await captureMutationState(tenantId, proposal);
  const summary: string[] = [];
  const createdCategoryIds: string[] = [];
  const createdProductIds: string[] = [];
  const createdArticleIds: string[] = [];
  if (proposal.tenant !== undefined) {
    summary.push(await applyTenantChanges(tenantId, proposal.tenant));
  }
  if (proposal.categories !== undefined) {
    const result = await applyCategoryChanges(tenantId, proposal.categories);
    summary.push(...result.summary);
    createdCategoryIds.push(...result.createdIds);
  }
  if (proposal.products !== undefined) {
    const result = await applyProductChanges(tenantId, proposal.products);
    summary.push(...result.summary);
    createdProductIds.push(...result.createdIds);
  }
  if (proposal.articles !== undefined) {
    const result = await applyArticleChanges(tenantId, proposal.articles);
    summary.push(...result.summary);
    createdArticleIds.push(...result.createdIds);
  }
  if (!summary.length) throw new Error("پیش‌نویس تغییر قابل اعمالی ندارد.");
  const after = await captureMutationState(tenantId, proposal, createdCategoryIds, createdProductIds);
  await db.execute({
    sql: `INSERT INTO platform_settings (key, value) VALUES (?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    args: [
      `${undoKeyPrefix}${tenantId}`,
      JSON.stringify({ tenantId, createdAt: Date.now(), proposal, createdCategoryIds, createdProductIds, createdArticleIds, before, after, summary }),
    ],
  });
  return summary;
}

async function applyTenantChanges(tenantId: string, value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("تنظیمات فروشگاه معتبر نیست.");
  const changes = value as Record<string, unknown>;
  const allowed = new Set(["name", "description", "heroTitle", "heroSubtitle", "businessType", "templateId", "theme"]);
  rejectUnknownKeys(changes, allowed);
  const current = await db.execute({
    sql: `SELECT name, description, hero_title, hero_subtitle,
                 business_type, template_id, theme_settings
          FROM tenants WHERE id = ? LIMIT 1`,
    args: [tenantId],
  });
  const row = current.rows[0];
  if (!row) throw new Error("فروشگاه پیدا نشد.");
  const assignments: string[] = [];
  const args: Array<string | null> = [];
  const setText = (key: string, column: string, max: number, required = false) => {
    if (changes[key] === undefined) return;
    if (typeof changes[key] !== "string") throw new Error(`مقدار ${key} باید متن باشد.`);
    const text = changes[key].trim();
    if (text.length > max || (required && !text)) throw new Error(`مقدار ${key} معتبر نیست.`);
    assignments.push(`${column} = ?`);
    args.push(text || null);
  };
  setText("name", "name", 120, true);
  setText("description", "description", 5000);
  setText("heroTitle", "hero_title", 200);
  setText("heroSubtitle", "hero_subtitle", 1000);
  setText("businessType", "business_type", 120);
  if (changes.templateId !== undefined) {
    if (typeof changes.templateId !== "string" || !templates.has(changes.templateId)) throw new Error("قالب پیشنهادی معتبر نیست.");
    assignments.push("template_id = ?");
    args.push(changes.templateId);
  }
  if (changes.theme !== undefined) {
    if (!changes.theme || typeof changes.theme !== "object" || Array.isArray(changes.theme)) throw new Error("پوسته پیشنهادی معتبر نیست.");
    const themePatch = changes.theme as Record<string, unknown>;
    const themeAllowed = new Set(["primary", "background", "text", "accent", "card", "surface", "muted", "border", "bgOpacity", "glassEffect", "copy", "layout"]);
    rejectUnknownKeys(themePatch, themeAllowed);
    const oldTheme = parseThemeSettings(row.theme_settings ?? DEFAULT_THEME_SETTINGS);
    const next = { ...oldTheme, ...themePatch } as Record<string, unknown>;
    if (themePatch.layout !== undefined) {
      next.layout = mergeStorefrontLayout(
        oldTheme.layout,
        assertStorefrontLayoutPatch(themePatch.layout),
      );
    }
    if (themePatch.copy !== undefined) {
      if (!themePatch.copy || typeof themePatch.copy !== "object" || Array.isArray(themePatch.copy)) throw new Error("متن‌های پوسته معتبر نیستند.");
      const copyPatch = themePatch.copy as Record<string, unknown>;
      const copyAllowed = new Set<string>(STOREFRONT_COPY_FIELDS.map((field) => field.key));
      rejectUnknownKeys(copyPatch, copyAllowed);
      next.copy = { ...oldTheme.copy, ...copyPatch };
    }
    const colorKeys = ["primary", "background", "text", "accent", "card", "surface", "muted", "border"];
    if (colorKeys.some((key) => themePatch[key] !== undefined)) {
      next.paletteMode = "custom";
      next.useTemplatePalette = false;
    }
    const parsedTheme = parseThemeSettings(next);
    assignments.push("theme_settings = ?");
    args.push(JSON.stringify(parsedTheme));
  }
  if (!assignments.length) throw new Error("هیچ تنظیم مجازی در پیش‌نویس نیست.");
  await db.execute({
    sql: `UPDATE tenants SET ${assignments.join(", ")} WHERE id = ?`,
    args: [...args, tenantId],
  });
  return "تنظیمات فروشگاه";
}

async function applyCategoryChanges(tenantId: string, value: unknown) {
  if (!Array.isArray(value) || value.length > 20) throw new Error("فهرست دسته‌بندی‌ها معتبر نیست.");
  const summaries: string[] = [];
  const createdIds: string[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("تغییر دسته‌بندی معتبر نیست.");
    const item = raw as Record<string, unknown>;
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (!name || name.length > 100) throw new Error("نام دسته‌بندی باید بین ۱ تا ۱۰۰ نویسه باشد.");
    const parentId = item.parentId == null ? null : readId(item.parentId);
    if (parentId) {
      const parent = await db.execute({
        sql: "SELECT id FROM categories WHERE id = ? AND tenant_id = ? LIMIT 1",
        args: [parentId, tenantId],
      });
      if (!parent.rows.length) throw new Error("دسته والد باید متعلق به همین فروشگاه باشد.");
    }
    if (item.operation === "create") {
      const id = randomUUID();
      const hasSortOrder = await hasColumn("categories", "sort_order");
      await db.execute({
        sql: hasSortOrder
          ? "INSERT INTO categories (id, tenant_id, name, parent_id, sort_order) VALUES (?, ?, ?, ?, 0)"
          : "INSERT INTO categories (id, tenant_id, name, parent_id) VALUES (?, ?, ?, ?)",
        args: hasSortOrder ? [id, tenantId, name, parentId] : [id, tenantId, name, parentId],
      });
      createdIds.push(id);
      summaries.push(`ایجاد دسته «${name}»`);
    } else if (item.operation === "rename") {
      const id = readId(item.id);
      if (!id) throw new Error("برای تغییر نام دسته، شناسه لازم است.");
      const updated = await db.execute({
        sql: "UPDATE categories SET name = ? WHERE id = ? AND tenant_id = ?",
        args: [name, id, tenantId],
      });
      if (!updated.rowsAffected) throw new Error("دسته‌بندی هدف پیدا نشد.");
      summaries.push(`تغییر نام دسته به «${name}»`);
    } else {
      throw new Error("فقط ایجاد یا تغییر نام دسته‌بندی مجاز است.");
    }
  }
  return { summary: summaries, createdIds };
}

async function applyProductChanges(tenantId: string, value: unknown) {
  if (!Array.isArray(value) || value.length > 20) throw new Error("فهرست محصولات معتبر نیست.");
  const columns = await tableColumns("products");
  const summaries: string[] = [];
  const createdIds: string[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("تغییر محصول معتبر نیست.");
    const item = raw as Record<string, unknown>;
    const operation = item.operation;
    const name = item.name === undefined ? undefined : (typeof item.name === "string" ? item.name.trim() : "");
    const description = item.description === undefined ? undefined : (typeof item.description === "string" ? item.description.trim() : "");
    const price = item.price === undefined ? undefined : Number(item.price);
    const categoryId = item.categoryId === undefined ? undefined : (item.categoryId === null ? null : readId(item.categoryId));
    const isVisible = item.isVisible === undefined ? undefined : item.isVisible;
    if (name !== undefined && (!name || name.length > 160)) throw new Error("نام محصول معتبر نیست.");
    if (description !== undefined && description.length > 20000) throw new Error("توضیحات محصول بیش از حد طولانی است.");
    if (price !== undefined && (!Number.isFinite(price) || price <= 0)) throw new Error("قیمت محصول باید عددی بزرگ‌تر از صفر باشد.");
    if (isVisible !== undefined && typeof isVisible !== "boolean") throw new Error("وضعیت نمایش محصول معتبر نیست.");
    if (categoryId) {
      const category = await db.execute({
        sql: "SELECT id FROM categories WHERE id = ? AND tenant_id = ? LIMIT 1",
        args: [categoryId, tenantId],
      });
      if (!category.rows.length) throw new Error("دسته‌بندی محصول متعلق به فروشگاه هدف نیست.");
    }
    if (operation === "create") {
      if (!name || price === undefined) throw new Error("برای ساخت محصول باید نام و قیمت مشخص باشد.");
      const values: Record<string, string | number | null> = {
        tenant_id: tenantId,
        name,
        title: name,
        description: description || null,
        price,
        category_id: categoryId ?? null,
        is_visible: isVisible === true ? 1 : 0,
        is_active: isVisible === true ? 1 : 0,
        condition: "new",
        labor_percentage: 0,
        specifications: "{}",
        custom_fields: "{}",
        images: "[]",
        image_url: null,
      };
      if (columns.has("shop_id")) {
        const tenant = await db.execute({
          sql: "SELECT name FROM tenants WHERE id = ? LIMIT 1",
          args: [tenantId],
        });
        const shop = await db.execute({
          sql: "SELECT id FROM shops WHERE name = ? ORDER BY id LIMIT 2",
          args: [String(tenant.rows[0]?.name ?? "")],
        });
        if (shop.rows.length !== 1) {
          throw new Error("برای این فروشگاه یک رکورد یکتای shops لازم است؛ محصولی ساخته نشد.");
        }
        values.shop_id = Number(shop.rows[0].id);
      }
      const integerId = String(columns.get("id")?.type ?? "").toUpperCase().includes("INT");
      const newId = randomUUID();
      const entries = Object.entries(values).filter(([key]) => columns.has(key));
      const names = entries.map(([key]) => key);
      const args: Array<string | number | null> = entries.map(([, entry]) => entry);
      if (!integerId) {
        names.unshift("id");
        args.unshift(newId);
      }
      const inserted = await db.execute({
        sql: `INSERT INTO products (${names.join(", ")}) VALUES (${names.map(() => "?").join(", ")})`,
        args,
      });
      createdIds.push(integerId ? String(inserted.lastInsertRowid) : newId);
      summaries.push(`ایجاد محصول «${name}» (پنهان تا وقتی نمایش آن انتخاب شود)`);
    } else if (operation === "update") {
      const id = readId(item.id);
      if (!id) throw new Error("برای ویرایش محصول شناسه لازم است.");
      const values: Record<string, string | number | null> = {};
      if (name !== undefined) {
        if (columns.has("name")) values.name = name;
        if (columns.has("title")) values.title = name;
      }
      if (description !== undefined && columns.has("description")) values.description = description || null;
      if (price !== undefined && columns.has("price")) values.price = price;
      if (categoryId !== undefined && columns.has("category_id")) values.category_id = categoryId;
      if (isVisible !== undefined) {
        if (columns.has("is_visible")) values.is_visible = isVisible ? 1 : 0;
        if (columns.has("is_active")) values.is_active = isVisible ? 1 : 0;
      }
      const entries = Object.entries(values);
      if (!entries.length) throw new Error("هیچ تغییر مجازی برای محصول وجود ندارد.");
      const updated = await db.execute({
        sql: `UPDATE products SET ${entries.map(([key]) => `${key} = ?`).join(", ")} WHERE id = ? AND tenant_id = ?`,
        args: [...entries.map(([, entry]) => entry), id, tenantId],
      });
      if (!updated.rowsAffected) throw new Error("محصول هدف پیدا نشد.");
      summaries.push(`ویرایش محصول ${name ? `«${name}»` : id.slice(0, 8)}`);
    } else {
      throw new Error("فقط ساخت یا ویرایش محصول مجاز است.");
    }
  }
  return { summary: summaries, createdIds };
}

type ArticlePreview = { title: string; content: string; isPublished: boolean };

function readArticlePreview(value: unknown): ArticlePreview[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [];
  const list = (value as Record<string, unknown>).articles;
  if (!Array.isArray(list)) return [];
  const output: ArticlePreview[] = [];
  for (const raw of list.slice(0, 5)) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const item = raw as Record<string, unknown>;
    if (typeof item.title !== "string" || typeof item.content !== "string") continue;
    output.push({
      title: item.title.trim().slice(0, 200),
      content: item.content.slice(0, 30000),
      isPublished: item.isPublished === true,
    });
  }
  return output;
}

function stripArticleIssues(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return value;
  const proposal = value as Record<string, unknown>;
  const list = proposal.articles;
  if (!Array.isArray(list)) return value;
  proposal.articles = list.map((raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return raw;
    const item = { ...(raw as Record<string, unknown>) };
    if (typeof item.title === "string") item.title = stripUnwantedScript(item.title).text;
    if (typeof item.content === "string") item.content = stripUnwantedScript(item.content).text;
    return item;
  });
  return proposal;
}

function readProposalArticleIssues(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [] as string[];
  const list = (value as Record<string, unknown>).articles;
  if (!Array.isArray(list)) return [] as string[];
  const tokens = new Set<string>();
  for (const raw of list) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const item = raw as Record<string, unknown>;
    for (const text of [item.title, item.content]) {
      if (typeof text !== "string") continue;
      for (const token of findUnwantedScriptTokens(text)) tokens.add(token);
    }
  }
  return [...tokens].slice(0, 6);
}

function articleSlug(value: string) {
  const normalized = value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized.slice(0, 90) || `article-${Date.now()}`;
}

// نویسه‌های چینی، کره‌ای، ژاپنی و روسی در متن فارسی اشتباه‌اند و مدل گاهی
// آن‌ها را در مقاله می‌گذارد. پیش از ذخیره، دقیقاً همان واژه‌ها پیدا و گزارش می‌شوند.
const unwantedScriptPattern =
  /[\u1100-\u11ff\u3130-\u318f\ua960-\ua97f\uac00-\ud7af\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u0400-\u04ff]/;

function findUnwantedScriptTokens(text: string) {
  const tokens = new Set<string>();
  for (const token of text.split(/\s+/)) {
    if (unwantedScriptPattern.test(token)) tokens.add(token.slice(0, 40));
    if (tokens.size >= 6) break;
  }
  return [...tokens];
}

// اگر مدل نویسهٔ چینی/کره‌ای/ژاپنی/روسی را در متن جا بگذارد، اعمال پیش‌نویس
// نباید با خطای مبهم شکست بخورد. همان واژهٔ خراب حذف می‌شود و به مدیر هم
// گفته می‌شود. متن فارسی و نشانه‌های سجاوندی دست‌نخورده می‌مانند.
function stripUnwantedScript(text: string) {
  let removed = false;
  const cleaned = text
    .split("\n")
    .map((line) =>
      line
        .replace(/\S*[\u1100-\u11ff\u3130-\u318f\ua960-\ua97f\uac00-\ud7af\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u0400-\u04ff]+\S*/g, () => {
          removed = true;
          return "";
        })
        .replace(/[ \t]{2,}/g, " ")
        .replace(/\s+([،.,!؟?:؛)»\]])/g, "$1")
        .replace(/\(\s+/g, "(")
        .trim(),
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { text: cleaned, removed };
}

async function uniqueArticleSlug(tenantId: string, requested: string, ignoreId?: string) {
  const base = articleSlug(requested);
  let slug = base;
  for (let attempt = 2; attempt < 40; attempt += 1) {
    const exists = await db.execute({
      sql: `SELECT id FROM articles WHERE tenant_id = ? AND slug = ?${ignoreId ? " AND id != ?" : ""} LIMIT 1`,
      args: ignoreId ? [tenantId, slug, ignoreId] : [tenantId, slug],
    });
    if (!exists.rows.length) return slug;
    slug = `${base}-${attempt}`;
  }
  return `${base}-${randomUUID().slice(0, 6)}`;
}

async function applyArticleChanges(tenantId: string, value: unknown) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 5) {
    throw new Error("فهرست مقالات معتبر نیست (حداکثر ۵ مقاله در هر پیش‌نویس).");
  }
  const summaries: string[] = [];
  const createdIds: string[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error("مقالهٔ پیشنهادی معتبر نیست.");
    }
    const item = raw as Record<string, unknown>;
    if (typeof item.title !== "string") throw new Error("عنوان مقاله لازم است.");
    if (typeof item.content !== "string") throw new Error("متن مقاله لازم است.");
    const targetId = readId(item.id);
    // اگر مدل به‌جای create/update واژهٔ دیگری بنویسد، با وجود شناسه ویرایش و
    // بدون شناسه ساخت انجام می‌شود؛ نه اینکه اعمال با خطا متوقف شود.
    const cleanedTitle = stripUnwantedScript(item.title.trim());
    const cleanedContent = stripUnwantedScript(item.content.trim());
    const title = cleanedTitle.text.slice(0, 200);
    const content = cleanedContent.text.slice(0, 30000);
    if (cleanedTitle.removed || cleanedContent.removed) {
      summaries.push("نویسهٔ غیرفارسی از متن مقاله پاک شد");
      if (!title) throw new Error("عنوان مقاله بعد از پاک‌سازی خالی شد؛ عنوان و متن فارسی بفرست.");
    }
    if (title.length < 3) throw new Error("عنوان مقاله باید حداقل ۳ نویسه باشد.");
    if (content.length < 40) throw new Error("متن مقاله خیلی کوتاه است؛ مقالهٔ کامل بنویس.");
    // وضعیت انتشار اگر بولی نبود، پیش‌فرض «پیش‌نویس» می‌شود؛ انتشار خودکار امن نیست.
    const publishedInput = item.isPublished;
    const requestedPublished = publishedInput === true
      || (typeof publishedInput === "string" && ["true", "published", "منتشر"].includes(publishedInput.trim().toLowerCase()));
    let coverImage: string | null = null;
    if (item.coverImage !== undefined && item.coverImage !== null) {
      if (typeof item.coverImage !== "string" || item.coverImage.length > 600) {
        throw new Error("نشانی تصویر مقاله معتبر نیست.");
      }
      coverImage = item.coverImage.trim() || null;
    }
    const existing = targetId
      ? await db.execute({
          sql: "SELECT id, slug, cover_image, is_published FROM articles WHERE id = ? AND tenant_id = ? LIMIT 1",
          args: [targetId, tenantId],
        })
      : null;
    if (targetId && !existing?.rows.length) {
      throw new Error("مقالهٔ هدف برای ویرایش پیدا نشد یا به این فروشگاه تعلق ندارد.");
    }
    if (existing?.rows.length) {
      const current = existing.rows[0];
      const requestedSlug = typeof item.slug === "string" && item.slug.trim()
        ? item.slug.trim()
        : String(current.slug ?? title);
      const slug = await uniqueArticleSlug(tenantId, requestedSlug, targetId);
      const isPublished = publishedInput === undefined
        ? Number(current.is_published) === 1 ? 1 : 0
        : requestedPublished ? 1 : 0;
      await db.execute({
        sql: `UPDATE articles SET title = ?, slug = ?, content = ?, cover_image = ?, is_published = ?,
                     updated_at = datetime('now')
              WHERE id = ? AND tenant_id = ?`,
        args: [
          title,
          slug,
          content,
          item.coverImage === undefined
            ? (current.cover_image == null ? null : String(current.cover_image))
            : coverImage,
          isPublished,
          targetId,
          tenantId,
        ],
      });
      summaries.push(`مقالهٔ «${title}» ویرایش شد`);
      continue;
    }
    const requestedSlug = typeof item.slug === "string" && item.slug.trim()
      ? item.slug.trim()
      : title;
    const slug = await uniqueArticleSlug(tenantId, requestedSlug);
    const id = randomUUID();
    const isPublished = requestedPublished ? 1 : 0;
    await db.execute({
      sql: `INSERT INTO articles (id, tenant_id, title, slug, content, cover_image, is_published, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'))`,
      args: [id, tenantId, title, slug, content, coverImage, isPublished],
    });
    createdIds.push(id);
    summaries.push(
      isPublished
        ? `مقالهٔ «${title}» ساخته و منتشر شد`
        : `مقالهٔ «${title}» به‌صورت پیش‌نویس ذخیره شد`,
    );
  }
  return { summary: summaries, createdIds };
}

type MutationState = {
  tenant: Record<string, unknown> | null;
  categories: Record<string, Record<string, unknown> | null>;
  products: Record<string, Record<string, unknown> | null>;
  articles: Record<string, Record<string, unknown> | null>;
};

async function captureMutationState(
  tenantId: string,
  proposal: Record<string, unknown>,
  createdCategoryIds: string[] = [],
  createdProductIds: string[] = [],
): Promise<MutationState> {
  let tenant: Record<string, unknown> | null = null;
  if (proposal.tenant !== undefined) {
    const result = await db.execute({
      sql: `SELECT name, description, hero_title, hero_subtitle,
                   business_type, template_id, theme_settings
            FROM tenants WHERE id = ? LIMIT 1`,
      args: [tenantId],
    });
    tenant = result.rows[0] ? { ...result.rows[0] } : null;
  }

  const categoryChanges = Array.isArray(proposal.categories) ? proposal.categories : [];
  const categoryIds = new Set<string>(createdCategoryIds);
  for (const raw of categoryChanges) {
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const item = raw as Record<string, unknown>;
      if (item.operation === "rename") {
        const id = readId(item.id);
        if (id) categoryIds.add(id);
      }
    }
  }
  const categories: MutationState["categories"] = {};
  for (const id of categoryIds) {
    const result = await db.execute({
      sql: "SELECT id, name, parent_id FROM categories WHERE id = ? AND tenant_id = ? LIMIT 1",
      args: [id, tenantId],
    });
    categories[id] = result.rows[0] ? { ...result.rows[0] } : null;
  }

  const productChanges = Array.isArray(proposal.products) ? proposal.products : [];
  const productIds = new Set<string>(createdProductIds);
  for (const raw of productChanges) {
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const item = raw as Record<string, unknown>;
      if (item.operation === "update") {
        const id = readId(item.id);
        if (id) productIds.add(id);
      }
    }
  }
  const available = await tableColumns("products");
  const productFields = [
    "id", "tenant_id", "name", "title", "description", "price",
    "category_id", "is_visible", "is_active",
  ].filter((column) => available.has(column));
  const products: MutationState["products"] = {};
  for (const id of productIds) {
    const result = await db.execute({
      sql: `SELECT ${productFields.join(", ")} FROM products WHERE id = ? AND tenant_id = ? LIMIT 1`,
      args: [id, tenantId],
    });
    products[id] = result.rows[0] ? { ...result.rows[0] } : null;
  }

  const articleChanges = Array.isArray(proposal.articles) ? proposal.articles : [];
  const articleIds = new Set<string>();
  for (const raw of articleChanges) {
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      const id = readId((raw as Record<string, unknown>).id);
      if (id) articleIds.add(id);
    }
  }
  const articles: MutationState["articles"] = {};
  for (const id of articleIds) {
    const result = await db.execute({
      sql: `SELECT id, title, slug, content, cover_image, is_published, updated_at
            FROM articles WHERE id = ? AND tenant_id = ? LIMIT 1`,
      args: [id, tenantId],
    });
    articles[id] = result.rows[0] ? { ...result.rows[0] } : null;
  }
  return { tenant, categories, products, articles };
}

async function rollbackLastChange(tenantId: string) {
  const key = `${undoKeyPrefix}${tenantId}`;
  const result = await db.execute({
    sql: "SELECT value FROM platform_settings WHERE key = ? LIMIT 1",
    args: [key],
  });
  const raw = result.rows[0]?.value;
  if (typeof raw !== "string") throw new Error("تغییر قابل بازگردانی برای این فروشگاه پیدا نشد.");
  let record: Record<string, unknown>;
  try {
    record = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    throw new Error("نسخه پشتیبان آخرین تغییر معتبر نیست؛ برای جلوگیری از آسیب، بازگردانی متوقف شد.");
  }
  if (record.tenantId !== tenantId || !record.proposal || !record.before || !record.after) {
    throw new Error("نسخه پشتیبان با فروشگاه هدف سازگار نیست.");
  }
  const proposal = record.proposal as Record<string, unknown>;
  const createdCategoryIds = Array.isArray(record.createdCategoryIds)
    ? record.createdCategoryIds.filter((id): id is string => typeof id === "string")
    : [];
  const createdProductIds = Array.isArray(record.createdProductIds)
    ? record.createdProductIds.filter((id): id is string => typeof id === "string")
    : [];
  const createdArticleIds = Array.isArray(record.createdArticleIds)
    ? record.createdArticleIds.filter((id): id is string => typeof id === "string")
    : [];
  const before = record.before as MutationState;
  const after = record.after as MutationState;
  const current = await captureMutationState(
    tenantId,
    proposal,
    createdCategoryIds,
    createdProductIds,
  );
  if (JSON.stringify(current) !== JSON.stringify(after)) {
    throw new Error("این فروشگاه پس از آخرین تغییر AI دوباره ویرایش شده است؛ برای اینکه تغییر دستی از بین نرود، بازگردانی خودکار انجام نشد.");
  }

  for (const id of createdProductIds) {
    if (await hasProductDependency(tenantId, id)) {
      throw new Error("یکی از محصولات ساخته‌شده پس از ثبت در سفارش یا سبد استفاده شده و حذفِ بازگشتی امن نیست.");
    }
  }
  for (const id of createdCategoryIds) {
    const [children, products] = await Promise.all([
      db.execute({ sql: "SELECT 1 FROM categories WHERE parent_id = ? AND tenant_id = ? LIMIT 1", args: [id, tenantId] }),
      db.execute({ sql: "SELECT 1 FROM products WHERE category_id = ? AND tenant_id = ? LIMIT 1", args: [id, tenantId] }),
    ]);
    if (children.rows.length || products.rows.length) {
      throw new Error("یکی از دسته‌بندی‌های ساخته‌شده اکنون زیرمجموعه یا محصول دارد؛ بازگردانی امن نیست.");
    }
  }

  for (const id of createdArticleIds) {
    await db.execute({ sql: "DELETE FROM articles WHERE id = ? AND tenant_id = ?", args: [id, tenantId] });
  }
  for (const [id, previous] of Object.entries(before.articles ?? {})) {
    if (!previous) continue;
    await db.execute({
      sql: `UPDATE articles SET title = ?, slug = ?, content = ?, cover_image = ?, is_published = ?, updated_at = ?
            WHERE id = ? AND tenant_id = ?`,
      args: [
        String(previous.title ?? ""),
        String(previous.slug ?? ""),
        String(previous.content ?? ""),
        previous.cover_image == null ? null : String(previous.cover_image),
        Number(previous.is_published) === 1 ? 1 : 0,
        String(previous.updated_at ?? ""),
        id,
        tenantId,
      ],
    });
  }

  const beforeState = before as MutationState;
  if (beforeState.tenant) {
    const columns = new Set(["name", "description", "hero_title", "hero_subtitle", "business_type", "template_id", "theme_settings"]);
    const entries = Object.entries(beforeState.tenant).filter(([column]) => columns.has(column));
    await db.execute({
      sql: `UPDATE tenants SET ${entries.map(([column]) => `${column} = ?`).join(", ")} WHERE id = ?`,
      args: [...entries.map(([, value]) => value as string | number | null), tenantId],
    });
  }
  for (const [id, previous] of Object.entries(beforeState.products)) {
    if (previous === null) {
      await db.execute({ sql: "DELETE FROM products WHERE id = ? AND tenant_id = ?", args: [id, tenantId] });
    } else {
      const columns = await tableColumns("products");
      const entries = Object.entries(previous).filter(([column]) => column !== "id" && column !== "tenant_id" && columns.has(column));
      await db.execute({
        sql: `UPDATE products SET ${entries.map(([column]) => `${column} = ?`).join(", ")} WHERE id = ? AND tenant_id = ?`,
        args: [...entries.map(([, value]) => value as string | number | null), id, tenantId],
      });
    }
  }
  for (const [id, previous] of Object.entries(beforeState.categories)) {
    if (previous === null) {
      await db.execute({ sql: "DELETE FROM categories WHERE id = ? AND tenant_id = ?", args: [id, tenantId] });
    } else {
      await db.execute({
        sql: "UPDATE categories SET name = ?, parent_id = ? WHERE id = ? AND tenant_id = ?",
        args: [String(previous.name), previous.parent_id == null ? null : String(previous.parent_id), id, tenantId],
      });
    }
  }
  await db.execute({ sql: "DELETE FROM platform_settings WHERE key = ?", args: [key] });
  const savedSummary = Array.isArray(record.summary) ? record.summary.join("، ") : "تغییرهای اخیر";
  return [`بازگردانی ${savedSummary}`];
}

async function hasProductDependency(tenantId: string, productId: string) {
  const result = await db.execute(
    `SELECT name FROM sqlite_master
     WHERE type = 'table' AND name IN ('tenant_cart_items', 'tenant_order_items', 'cart_items', 'order_items')`,
  );
  for (const row of result.rows) {
    const table = String(row.name);
    const columns = await db.execute(`PRAGMA table_info(${table})`);
    if (!columns.rows.some((column) => String(column.name) === "product_id")) continue;
    const hasTenant = columns.rows.some((column) => String(column.name) === "tenant_id");
    const dependency = await db.execute({
      sql: `SELECT 1 FROM ${table} WHERE product_id = ?${hasTenant ? " AND tenant_id = ?" : ""} LIMIT 1`,
      args: hasTenant ? [productId, tenantId] : [productId],
    });
    if (dependency.rows.length) return true;
  }
  return false;
}

async function tableColumns(table: "products" | "categories") {
  const result = await db.execute(`PRAGMA table_info(${table})`);
  return new Map(result.rows.map((row) => [String(row.name), row]));
}

async function hasColumn(table: "products" | "categories", column: string) {
  return (await tableColumns(table)).has(column);
}

function rejectUnknownKeys(value: Record<string, unknown>, allowed: Set<string>) {
  const unknown = Object.keys(value).find((key) => !allowed.has(key));
  if (unknown) throw new Error(`فیلد غیرمجاز در پیش‌نویس: ${unknown}`);
}
