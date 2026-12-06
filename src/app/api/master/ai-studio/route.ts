import { getSuperAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import { getProviderRows, upsertProviderRow } from "@/lib/ai-store";
import { DEFAULT_STORE_SLUG, DEFAULT_TENANT_ID } from "@/lib/storefront-types";
import {
  AI_STUDIO_SECTIONS,
  STUDIO_MODELS,
  findSection,
  isCatalogDue,
  type StudioSettings,
} from "@/lib/ai-studio/catalog";
import {
  generateCodePatch,
  generateMediaAsset,
  generateSectionContent,
  type MediaKind,
} from "@/lib/ai-studio/generate";
import { syncModelCatalog } from "@/lib/ai-studio/sync";
import {
  MASTER_SCOPE,
  createChangeSet,
  decideChangeSet,
  getStudioSettings,
  listAgents,
  listCatalog,
  listChangeSets,
  listMedia,
  readOverrides,
  readStorePersona,
  saveAgent,
  saveMedia,
  saveStudioSettings,
  writeStorePersona,
  type StorePersona,
} from "@/lib/ai-studio/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const text = (value: unknown, max = 4000): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

async function listTenants() {
  const result = await db.execute("SELECT id, name, domain FROM tenants ORDER BY name");
  return result.rows.map((row) => {
    const id = String(row.id);
    return {
      id,
      name: String(row.name),
      domain: row.domain == null ? null : String(row.domain),
      slug: id.toLowerCase() === DEFAULT_TENANT_ID ? DEFAULT_STORE_SLUG : id,
    };
  });
}

async function state(tenantId: string) {
  const [settings, agents, changes, media, catalog, persona, overrides, providerRows, tenants] =
    await Promise.all([
      getStudioSettings(),
      listAgents(MASTER_SCOPE),
      listChangeSets(tenantId),
      listMedia(tenantId),
      listCatalog(),
      readStorePersona(tenantId),
      readOverrides(tenantId),
      getProviderRows(tenantId),
      listTenants(),
    ]);
  return {
    settings,
    agents,
    changes,
    media,
    catalog: catalog.length > 0 ? catalog : STUDIO_MODELS,
    persona,
    overrides,
    tenants,
    sections: AI_STUDIO_SECTIONS,
    providers: providerRows.map((row) => ({
      provider: row.provider,
      model: row.model,
      hasKey: row.apiKey.length > 0,
      enabled: row.enabled,
      baseUrl: row.baseUrl,
    })),
  };
}

export async function GET(request: Request) {
  try {
    await getSuperAdminContext();
    const tenantId =
      text(new URL(request.url).searchParams.get("tenantId"), 120) || DEFAULT_TENANT_ID;
    let settings = await getStudioSettings();
    if (isCatalogDue(settings)) {
      await syncModelCatalog(tenantId);
      settings = await getStudioSettings();
    }
    return Response.json({ ...(await state(tenantId)), settings });
  } catch (error) {
    console.error("AI studio bootstrap failed", error);
    return Response.json({ error: "بارگذاری استودیو هوش مصنوعی انجام نشد." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { email } = await getSuperAdminContext();
    const body = (await request.json()) as Record<string, unknown>;
    const action = text(body.action, 60);
    const tenantId = text(body.tenantId, 120) || DEFAULT_TENANT_ID;

    if (action === "save-agent") {
      if (!findSection(text(body.section, 40))) {
        return Response.json({ error: "بخش انتخاب‌شده معتبر نیست." }, { status: 400 });
      }
      await saveAgent(MASTER_SCOPE, {
        section: text(body.section, 40),
        provider: text(body.provider, 40),
        model: text(body.model, 120),
        tier: text(body.tier, 10),
        temperature: typeof body.temperature === "number" ? body.temperature : undefined,
        personaPrompt: text(body.personaPrompt),
        duties: text(body.duties),
        enabled: body.enabled !== false,
      });
      return Response.json({ ok: true, agents: await listAgents(MASTER_SCOPE) });
    }

    if (action === "save-settings") {
      const patch: Partial<StudioSettings> = {};
      if (typeof body.autoRefreshEnabled === "boolean") patch.autoRefreshEnabled = body.autoRefreshEnabled;
      if (typeof body.autoRefreshHours === "number") {
        patch.autoRefreshHours = Math.min(168, Math.max(1, Math.round(body.autoRefreshHours)));
      }
      if (text(body.catalogTier, 10)) {
        patch.catalogTier =
          body.catalogTier === "free" || body.catalogTier === "paid" ? body.catalogTier : "all";
      }
      if (typeof body.siteBaseUrl === "string") patch.siteBaseUrl = text(body.siteBaseUrl, 400);
      if (body.masterPersona && typeof body.masterPersona === "object") {
        const persona = body.masterPersona as Record<string, unknown>;
        const current = await getStudioSettings();
        patch.masterPersona = {
          prompt: text(persona.prompt) || current.masterPersona.prompt,
          duties: text(persona.duties) || current.masterPersona.duties,
          tone: text(persona.tone, 120) || current.masterPersona.tone,
        };
      }
      return Response.json({ ok: true, settings: await saveStudioSettings(patch) });
    }

    if (action === "save-key") {
      const provider = text(body.provider, 40);
      if (!provider) return Response.json({ error: "سرویس‌دهنده را انتخاب کنید." }, { status: 400 });
      const apiKey = text(body.apiKey, 400);
      await upsertProviderRow({
        tenantId,
        provider,
        model: text(body.model, 120),
        apiKey: apiKey || undefined,
        baseUrl: text(body.baseUrl, 400) || undefined,
        enabled: body.enabled !== false,
      });
      return Response.json({ ok: true });
    }

    if (action === "save-persona") {
      const persona: Partial<StorePersona> = {
        displayName: text(body.displayName, 120),
        mode: body.mode === "secretary" || body.mode === "general" ? body.mode : "site",
        allowedTopics: text(body.allowedTopics),
        customPrompt: text(body.customPrompt),
        duties: text(body.duties),
      };
      await writeStorePersona(tenantId, persona);
      return Response.json({ ok: true, persona: await readStorePersona(tenantId) });
    }

    if (action === "generate-content" || action === "storyboard") {
      const section = action === "storyboard" ? "media" : text(body.section, 40);
      if (!findSection(section)) {
        return Response.json({ error: "بخش انتخاب‌شده معتبر نیست." }, { status: 400 });
      }
      const agents = await listAgents(MASTER_SCOPE);
      const agent = agents.find((item) => item.section === section);
      if (!agent || !agent.enabled) {
        return Response.json(
          { error: "دستیار این بخش غیرفعال است. ابتدا در تب دستیارها فعالش کنید." },
          { status: 400 },
        );
      }
      const draft = await generateSectionContent({
        tenantId,
        agent,
        brief: text(body.brief, 4000),
        context: text(body.context, 4000),
      });
      return Response.json({ ok: true, draft: { ...draft, section } });
    }

    if (action === "generate-code") {
      const agents = await listAgents(MASTER_SCOPE);
      const agent = agents.find((item) => item.section === "code");
      if (!agent) return Response.json({ error: "دستیار کد پیدا نشد." }, { status: 400 });
      const patch = await generateCodePatch({ tenantId, agent, brief: text(body.brief, 4000) });
      return Response.json({ ok: true, patch });
    }

    if (action === "save-change") {
      const payload =
        body.payload && typeof body.payload === "object"
          ? (body.payload as Record<string, unknown>)
          : null;
      if (!payload || Object.keys(payload).length === 0) {
        return Response.json({ error: "محتوایی برای ثبت وجود ندارد." }, { status: 400 });
      }
      const change = await createChangeSet({
        scope: tenantId,
        tenantId,
        kind: text(body.kind, 40) || "content",
        title: text(body.title, 200) || "تغییر هوش مصنوعی",
        summary: text(body.summary, 1000),
        payload,
        actor: email,
      });
      return Response.json({ ok: true, change });
    }

    if (action === "decide-change") {
      const id = text(body.id, 80);
      const decision = body.decision;
      if (!id) return Response.json({ error: "شناسهٔ تغییر مشخص نشده است." }, { status: 400 });
      if (decision !== "approve" && decision !== "reject" && decision !== "rollback") {
        return Response.json({ error: "تصمیم انتخاب‌شده معتبر نیست." }, { status: 400 });
      }
      if (decision !== "reject" && body.confirm !== true) {
        return Response.json(
          { error: "اعمال یا بازگردانی تغییر نیازمند تأیید صریح شماست." },
          { status: 400 },
        );
      }
      const result = await decideChangeSet({ id, decision });
      return Response.json({ ok: true, status: result.status });
    }

    if (action === "generate-media") {
      const kind = text(body.kind, 20) as MediaKind;
      if (!["logo", "image", "gif", "video"].includes(kind)) {
        return Response.json({ error: "نوع رسانه معتبر نیست." }, { status: 400 });
      }
      const prompt = text(body.prompt, 2000);
      if (!prompt) return Response.json({ error: "توضیح تصویر را بنویسید." }, { status: 400 });
      const asset = await generateMediaAsset({ tenantId, scope: tenantId, kind, prompt });
      const saved = await saveMedia({
        scope: tenantId,
        tenantId,
        kind,
        prompt,
        url: asset.url,
        storagePath: asset.storagePath,
        provider: asset.provider,
      });
      return Response.json({ ok: true, asset: saved });
    }

    if (action === "refresh-catalog") {
      const result = await syncModelCatalog(tenantId);
      return Response.json({
        ok: true,
        models: result.models,
        errors: result.errors,
        settings: await getStudioSettings(),
      });
    }

    return Response.json({ error: "درخواست نامشخص است." }, { status: 400 });
  } catch (error) {
    console.error("AI studio action failed", error);
    return Response.json(
      { error: error instanceof Error ? error.message : "اجرای این عملیات انجام نشد." },
      { status: 500 },
    );
  }
}
