import { getSuperAdminContext } from "@/lib/admin-context";
import { db } from "@/lib/db";
import { getProviderRows } from "@/lib/ai-store";
import { DEFAULT_STORE_SLUG, DEFAULT_TENANT_ID } from "@/lib/storefront-types";
import { AI_STUDIO_SECTIONS, STUDIO_MODELS } from "@/lib/ai-studio/catalog";
import {
  MASTER_SCOPE,
  getStudioSettings,
  listAgents,
  listCatalog,
  listChangeSets,
  listMedia,
  readOverrides,
  readStorePersona,
} from "@/lib/ai-studio/store";
import StudioPanel from "./studio-panel";
import type { StudioState } from "./studio-kit";

export const dynamic = "force-dynamic";

export default async function AiStudioPage() {
  const { email } = await getSuperAdminContext();

  const result = await db.execute("SELECT id, name, domain FROM tenants ORDER BY name");
  const tenants = result.rows.map((row) => {
    const id = String(row.id);
    return {
      id,
      name: String(row.name),
      domain: row.domain == null ? null : String(row.domain),
      slug: id.toLowerCase() === DEFAULT_TENANT_ID ? DEFAULT_STORE_SLUG : id,
    };
  });
  const tenantId = tenants[0]?.id ?? DEFAULT_TENANT_ID;

  const [settings, agents, changes, media, catalog, persona, overrides, providerRows] =
    await Promise.all([
      getStudioSettings(),
      listAgents(MASTER_SCOPE),
      listChangeSets(tenantId),
      listMedia(tenantId),
      listCatalog(),
      readStorePersona(tenantId),
      readOverrides(tenantId),
      getProviderRows(tenantId),
    ]);

  const initial: StudioState = {
    settings,
    agents,
    changes,
    media,
    catalog: catalog.length > 0 ? catalog : STUDIO_MODELS,
    persona,
    overrides,
    providers: providerRows.map((row) => ({
      provider: row.provider,
      model: row.model,
      hasKey: row.apiKey.length > 0,
      enabled: row.enabled,
      baseUrl: row.baseUrl,
    })),
    tenants,
    sections: AI_STUDIO_SECTIONS,
    account: email,
  };

  return <StudioPanel initial={initial} />;
}
