import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getStoreBySlug } from "@/lib/storefront-data";
import ReelsPlayer, { type ReelItem } from "../../reels-player";

export default async function TenantReelsPage(props: PageProps<"/[tenant_slug]/reels">) {
  const { tenant_slug: slug } = await props.params;
  const store = await getStoreBySlug(slug);
  if (!store || !store.enabledModules.includes("reels")) notFound();
  const [result, settingsResult] = await Promise.all([
    db.execute({
      sql: `SELECT id, title, video_url, caption
            FROM reels WHERE tenant_id = ? AND is_published = 1
            ORDER BY sort_order DESC, created_at DESC`,
      args: [store.id],
    }),
    db.execute({
      sql: "SELECT * FROM reel_settings WHERE tenant_id = ?",
      args: [store.id],
    }),
  ]);
  const reels: ReelItem[] = result.rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    videoUrl: String(row.video_url),
    caption: String(row.caption ?? ""),
  }));
  const settingsRow = settingsResult.rows[0];
  const reelSettings = {
    showLogo: settingsRow ? Number(settingsRow.show_logo) === 1 : true,
    logoPosition: String(settingsRow?.logo_position ?? "top-right"),
    logoSize: settingsRow ? Number(settingsRow.logo_size) : 96,
    logoOpacity: settingsRow ? Number(settingsRow.logo_opacity) : 90,
    showPreroll: settingsRow ? Number(settingsRow.show_preroll) === 1 : true,
    showPostroll: settingsRow ? Number(settingsRow.show_postroll) === 1 : true,
    allowDownload: settingsRow ? Number(settingsRow.allow_download) === 1 : false,
  };
  return (
    <main>
      <h1 className="sr-only">ریلز {store.name}</h1>
      {reels.length ? (
        <ReelsPlayer logoUrl={store.logoUrl} reels={reels} settings={reelSettings} storeName={store.name} />
      ) : (
        <p className="mx-auto max-w-md px-5 py-20 text-center text-sm text-[var(--color-muted)]">هنوز ریلزی منتشر نشده است.</p>
      )}
    </main>
  );
}
