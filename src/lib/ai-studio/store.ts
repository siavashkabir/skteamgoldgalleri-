import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase";
import {
  AI_STUDIO_SECTIONS,
  DEFAULT_STUDIO_SETTINGS,
  defaultAgent,
  findSection,
  isSectionId,
  parseTier,
  type AgentConfig,
  type AiStudioSectionId,
  type ModelOption,
  type StudioSettings,
} from "./catalog";

export const MASTER_SCOPE = "master";

/* eslint-disable @typescript-eslint/no-explicit-any */
type DB = Awaited<ReturnType<typeof getSupabaseAdminClient>>;
type Err = { message: string } | null;
type List = { data: any[] | null; error: Err };
type Row = { data: any | null; error: Err };
type Write = { error: Err };
type Filter = PromiseLike<List> & {
  eq(c: string, v: string): Filter;
  in(c: string, v: string[]): Filter;
  order(c: string, o: { ascending: boolean }): Filter;
  limit(n: number): Filter;
  maybeSingle(): PromiseLike<Row>;
};
type Mut = { eq(c: string, v: string): PromiseLike<Write> };
type Tbl = {
  select(c?: string): Filter;
  insert(r: Record<string, unknown>): PromiseLike<Write>;
  upsert(r: Record<string, unknown> | Record<string, unknown>[], o: { onConflict: string }): PromiseLike<Write>;
  update(r: Record<string, unknown>): Mut;
  delete(): Mut;
};
function tbl(sb: DB, name: string): Tbl {
  return sb.from(name) as unknown as Tbl;
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");
const rec = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

const SET = "ai_studio_settings";
const AG = "ai_agents";
const CH = "ai_change_sets";
const MD = "ai_media_assets";
const CT = "ai_model_catalog";

async function readScope(scope: string): Promise<Record<string, unknown> | null> {
  const sb = await getSupabaseAdminClient();
  const { data, error } = await tbl(sb, SET).select("data").eq("scope", scope).maybeSingle();
  if (error) {
    console.error("ai_studio_settings read failed", error.message);
    return null;
  }
  return data ? rec((data as Record<string, unknown>).data) : null;
}

async function writeScope(scope: string, data: Record<string, unknown>): Promise<void> {
  const sb = await getSupabaseAdminClient();
  const { error } = await tbl(sb, SET).upsert(
    { scope, data, updated_at: new Date().toISOString() },
    { onConflict: "scope" },
  );
  if (error) throw new Error(`ذخیرهٔ تنظیمات استودیو انجام نشد: ${error.message}`);
}

export function parseStudioSettings(data: Record<string, unknown>): StudioSettings {
  const p = rec(data.masterPersona);
  const hours =
    typeof data.autoRefreshHours === "number" && data.autoRefreshHours >= 1 && data.autoRefreshHours <= 168
      ? Math.round(data.autoRefreshHours)
      : DEFAULT_STUDIO_SETTINGS.autoRefreshHours;
  return {
    autoRefreshEnabled:
      typeof data.autoRefreshEnabled === "boolean"
        ? data.autoRefreshEnabled
        : DEFAULT_STUDIO_SETTINGS.autoRefreshEnabled,
    autoRefreshHours: hours,
    catalogTier: parseTier(data.catalogTier),
    masterPersona: {
      prompt: str(p.prompt) || DEFAULT_STUDIO_SETTINGS.masterPersona.prompt,
      duties: str(p.duties) || DEFAULT_STUDIO_SETTINGS.masterPersona.duties,
      tone: str(p.tone) || DEFAULT_STUDIO_SETTINGS.masterPersona.tone,
    },
    lastCatalogSync: typeof data.lastCatalogSync === "string" ? data.lastCatalogSync : null,
    siteBaseUrl: str(data.siteBaseUrl),
  };
}

export async function getStudioSettings(): Promise<StudioSettings> {
  return parseStudioSettings((await readScope(MASTER_SCOPE)) ?? {});
}

export async function saveStudioSettings(
  patch: Partial<StudioSettings>,
): Promise<StudioSettings> {
  const current = await readScope(MASTER_SCOPE);
  const next = { ...parseStudioSettings(current ?? {}), ...patch };
  await writeScope(MASTER_SCOPE, { ...(current ?? {}), ...next });
  return next;
}

export async function listAgents(scope: string): Promise<AgentConfig[]> {
  const sb = await getSupabaseAdminClient();
  const { data, error } = await tbl(sb, AG)
    .select("section, provider, model, tier, temperature, persona_prompt, duties, enabled, updated_at")
    .eq("scope", scope);
  const stored = new Map<AiStudioSectionId, AgentConfig>();
  if (error) console.error("ai_agents read failed", error.message);
  for (const raw of data ?? []) {
    const row = raw as Record<string, unknown>;
    const section = str(row.section);
    if (!isSectionId(section)) continue;
    stored.set(section, {
      section,
      provider: str(row.provider),
      model: str(row.model),
      tier: parseTier(row.tier),
      temperature: typeof row.temperature === "number" ? row.temperature : 0.6,
      personaPrompt: str(row.persona_prompt),
      duties: str(row.duties),
      enabled: row.enabled !== false,
      updatedAt: row.updated_at == null ? null : String(row.updated_at),
    });
  }
  return AI_STUDIO_SECTIONS.map((section) => stored.get(section.id) ?? defaultAgent(section));
}

export async function saveAgent(
  scope: string,
  input: {
    section: string;
    provider?: string;
    model?: string;
    tier?: string;
    temperature?: number;
    personaPrompt?: string;
    duties?: string;
    enabled?: boolean;
  },
): Promise<void> {
  if (!isSectionId(input.section)) throw new Error("بخش انتخاب‌شده معتبر نیست.");
  const def = findSection(input.section);
  const sb = await getSupabaseAdminClient();
  const { error } = await tbl(sb, AG).upsert(
    {
      scope,
      section: input.section,
      provider: (input.provider || def?.defaultProvider || "groq").slice(0, 40),
      model: (input.model || def?.defaultModel || "").slice(0, 120),
      tier: parseTier(input.tier),
      temperature:
        typeof input.temperature === "number" && input.temperature >= 0 && input.temperature <= 2
          ? Math.round(input.temperature * 100) / 100
          : 0.6,
      persona_prompt: (input.personaPrompt ?? "").slice(0, 4000),
      duties: (input.duties ?? "").slice(0, 4000),
      enabled: input.enabled !== false,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "scope,section" },
  );
  if (error) throw new Error(`ذخیرهٔ دستیار انجام نشد: ${error.message}`);
}

export async function listCatalog(): Promise<ModelOption[]> {
  const sb = await getSupabaseAdminClient();
  const { data, error } = await tbl(sb, CT).select("id, provider, label, tier").order("provider", { ascending: true });
  if (error) {
    console.error("ai_model_catalog read failed", error.message);
    return [];
  }
  return (data ?? [])
    .map((raw) => {
      const row = raw as Record<string, unknown>;
      const id = str(row.id);
      if (!id) return null;
      return {
        id,
        label: str(row.label) || id,
        provider: str(row.provider),
        tier: row.tier === "paid" ? "paid" : "free",
      } as ModelOption;
    })
    .filter((m): m is ModelOption => m !== null);
}

export async function replaceCatalog(models: ModelOption[]): Promise<void> {
  if (models.length === 0) return;
  const sb = await getSupabaseAdminClient();
  const { error } = await tbl(sb, CT).upsert(
    models.map((m) => ({ id: m.id, provider: m.provider, label: m.label, tier: m.tier, synced_at: new Date().toISOString() })),
    { onConflict: "id" },
  );
  if (error) throw new Error(`ذخیرهٔ فهرست مدل‌ها انجام نشد: ${error.message}`);
}

export type MenuItem = { label: string; href: string };

export type SiteOverrides = {
  name?: string;
  description?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  logoUrl?: string;
  menu?: MenuItem[];
  customCss?: string;
  theme?: Record<string, string>;
};

export function parseOverrides(value: unknown): SiteOverrides {
  const raw = rec(value);
  const out: SiteOverrides = {};
  if (typeof raw.name === "string") out.name = raw.name.slice(0, 120);
  if (typeof raw.description === "string") out.description = raw.description.slice(0, 4000);
  if (typeof raw.heroTitle === "string") out.heroTitle = raw.heroTitle.slice(0, 200);
  if (typeof raw.heroSubtitle === "string") out.heroSubtitle = raw.heroSubtitle.slice(0, 400);
  if (typeof raw.logoUrl === "string") out.logoUrl = raw.logoUrl.slice(0, 1000);
  if (typeof raw.customCss === "string") out.customCss = raw.customCss.slice(0, 8000);
  if (Array.isArray(raw.menu)) {
    const menu: MenuItem[] = [];
    for (const item of raw.menu) {
      const entry = rec(item);
      const label = str(entry.label).trim().slice(0, 60);
      const href = str(entry.href).trim().slice(0, 400);
      if (label && href) menu.push({ label, href });
    }
    if (menu.length > 0) out.menu = menu.slice(0, 12);
  }
  const theme = rec(raw.theme);
  const entries = Object.entries(theme).filter((e): e is [string, string] => typeof e[1] === "string");
  if (entries.length > 0) {
    out.theme = Object.fromEntries(entries.map(([k, v]) => [k, v.slice(0, 40)]));
  }
  return out;
}

export async function readOverrides(scope: string): Promise<SiteOverrides> {
  const data = await readScope(scope);
  return data ? parseOverrides(data.overrides) : {};
}

export async function writeOverrides(scope: string, overrides: SiteOverrides): Promise<void> {
  await writeScope(scope, { ...((await readScope(scope)) ?? {}), overrides });
}

export type ChangeStatus = "pending" | "approved" | "rejected" | "rolled_back";

export type ChangeSet = {
  id: string;
  scope: string;
  tenantId: string | null;
  kind: string;
  title: string;
  status: ChangeStatus;
  payload: Record<string, unknown>;
  summary: string;
  createdBy: string;
  createdAt: string;
  decidedAt: string | null;
};

function mapChange(raw: Record<string, unknown>): ChangeSet {
  const s = str(raw.status);
  return {
    id: str(raw.id),
    scope: str(raw.scope),
    tenantId: raw.tenant_id == null ? null : String(raw.tenant_id),
    kind: str(raw.kind),
    title: str(raw.title),
    status: s === "approved" || s === "rejected" || s === "rolled_back" ? s : "pending",
    payload: rec(raw.payload),
    summary: str(raw.summary),
    createdBy: str(raw.created_by),
    createdAt: raw.created_at == null ? "" : String(raw.created_at),
    decidedAt: raw.decided_at == null ? null : String(raw.decided_at),
  };
}

export async function listChangeSets(scope: string, limit = 40): Promise<ChangeSet[]> {
  const sb = await getSupabaseAdminClient();
  const { data, error } = await tbl(sb, CH)
    .select("id, scope, tenant_id, kind, title, status, payload, summary, created_by, created_at, decided_at")
    .eq("scope", scope)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("ai_change_sets read failed", error.message);
    return [];
  }
  return (data ?? []).map((raw) => mapChange(raw as Record<string, unknown>));
}

export async function createChangeSet(input: {
  scope: string;
  tenantId: string | null;
  kind: string;
  title: string;
  summary: string;
  payload: Record<string, unknown>;
  actor: string;
}): Promise<ChangeSet> {
  const sb = await getSupabaseAdminClient();
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const { error } = await tbl(sb, CH).insert({
    id,
    scope: input.scope,
    tenant_id: input.tenantId,
    kind: input.kind,
    title: input.title.slice(0, 200),
    status: "pending",
    payload: input.payload,
    summary: input.summary.slice(0, 1000),
    created_by: input.actor.slice(0, 200),
    created_at: createdAt,
  });
  if (error) throw new Error(`ثبت تغییر انجام نشد: ${error.message}`);
  return {
    id,
    scope: input.scope,
    tenantId: input.tenantId,
    kind: input.kind,
    title: input.title,
    status: "pending",
    payload: input.payload,
    summary: input.summary,
    createdBy: input.actor,
    createdAt,
    decidedAt: null,
  };
}

export async function decideChangeSet(input: {
  id: string;
  decision: "approve" | "reject" | "rollback";
}): Promise<{ status: ChangeStatus }> {
  const sb = await getSupabaseAdminClient();
  const { data, error } = await tbl(sb, CH)
    .select("id, scope, tenant_id, status, payload, previous")
    .eq("id", input.id)
    .maybeSingle();
  if (error) throw new Error(`خواندن تغییر انجام نشد: ${error.message}`);
  if (!data) throw new Error("تغییر مورد نظر پیدا نشد.");
  const row = data as Record<string, unknown>;
  const status = str(row.status);
  const scope = str(row.scope) || MASTER_SCOPE;
  const now = new Date().toISOString();
  const set = async (patch: Record<string, unknown>) => {
    const { error: e } = await tbl(sb, CH).update(patch).eq("id", input.id);
    if (e) throw new Error(`به‌روزرسانی تغییر انجام نشد: ${e.message}`);
  };

  if (input.decision === "reject") {
    if (status !== "pending") throw new Error("فقط تغییر در انتظار تأیید قابل رد شدن است.");
    await set({ status: "rejected", decided_at: now });
    return { status: "rejected" };
  }

  if (input.decision === "approve") {
    if (status !== "pending") throw new Error("این تغییر قبلاً بررسی شده است.");
    const previous = await readOverrides(scope);
    const merged = parseOverrides({ ...previous, ...parseOverrides(row.payload) });
    await writeOverrides(scope, merged);
    await set({ status: "approved", decided_at: now, previous });
    return { status: "approved" };
  }

  if (status !== "approved") throw new Error("فقط تغییر تأییدشده قابل بازگردانی است.");
  await writeOverrides(scope, parseOverrides(row.previous));
  await set({ status: "rolled_back", rolled_back_at: now });
  return { status: "rolled_back" };
}

export type MediaAsset = {
  id: string;
  kind: string;
  prompt: string;
  url: string;
  provider: string;
  createdAt: string;
};

export async function listMedia(scope: string, limit = 24): Promise<MediaAsset[]> {
  const sb = await getSupabaseAdminClient();
  const { data, error } = await tbl(sb, MD)
    .select("id, kind, prompt, url, provider, created_at")
    .eq("scope", scope)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("ai_media_assets read failed", error.message);
    return [];
  }
  return (data ?? []).map((raw) => {
    const row = raw as Record<string, unknown>;
    return {
      id: str(row.id),
      kind: str(row.kind),
      prompt: str(row.prompt),
      url: str(row.url),
      provider: str(row.provider),
      createdAt: row.created_at == null ? "" : String(row.created_at),
    };
  });
}

export async function saveMedia(input: {
  scope: string;
  tenantId: string | null;
  kind: string;
  prompt: string;
  url: string;
  storagePath: string;
  provider: string;
}): Promise<MediaAsset> {
  const sb = await getSupabaseAdminClient();
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const { error } = await tbl(sb, MD).insert({
    id,
    scope: input.scope,
    tenant_id: input.tenantId,
    kind: input.kind,
    prompt: input.prompt.slice(0, 2000),
    url: input.url,
    storage_path: input.storagePath,
    provider: input.provider,
    created_at: createdAt,
  });
  if (error) throw new Error(`ثبت فایل رسانه انجام نشد: ${error.message}`);
  return { id, kind: input.kind, prompt: input.prompt, url: input.url, provider: input.provider, createdAt };
}

export type StorePersona = {
  displayName: string;
  mode: string;
  allowedTopics: string;
  customPrompt: string;
  duties: string;
};

export const DEFAULT_STORE_PERSONA: StorePersona = {
  displayName: "",
  mode: "site",
  allowedTopics: "",
  customPrompt: "",
  duties: "",
};

export async function readStorePersona(tenantId: string): Promise<StorePersona> {
  const sb = await getSupabaseAdminClient();
  const { data, error } = await tbl(sb, "ai_personas")
    .select("display_name, mode, allowed_topics, custom_prompt, duties")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) {
    console.error("ai_personas read failed", error.message);
    return DEFAULT_STORE_PERSONA;
  }
  if (!data) return DEFAULT_STORE_PERSONA;
  const row = data as Record<string, unknown>;
  return {
    displayName: str(row.display_name),
    mode: row.mode === "secretary" || row.mode === "general" ? row.mode : "site",
    allowedTopics: str(row.allowed_topics),
    customPrompt: str(row.custom_prompt),
    duties: str(row.duties),
  };
}

export async function writeStorePersona(
  tenantId: string,
  input: Partial<StorePersona>,
): Promise<void> {
  const current = await readStorePersona(tenantId);
  const next = { ...current, ...input };
  const sb = await getSupabaseAdminClient();
  const { error } = await tbl(sb, "ai_personas").upsert(
    {
      tenant_id: tenantId,
      mode: next.mode === "secretary" || next.mode === "general" ? next.mode : "site",
      allowed_topics: next.allowedTopics.slice(0, 4000),
      custom_prompt: next.customPrompt.slice(0, 4000),
      display_name: next.displayName.slice(0, 120),
      duties: next.duties.slice(0, 4000),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id" },
  );
  if (error) throw new Error(`ذخیرهٔ شخصیت فروشگاه انجام نشد: ${error.message}`);
}
