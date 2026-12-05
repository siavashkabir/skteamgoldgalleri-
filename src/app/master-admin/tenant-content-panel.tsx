"use client";

import { useCallback, useEffect, useState } from "react";
import {
  deleteTenantArticle,
  deleteTenantReel,
  listTenantArticles,
  listTenantReels,
  saveTenantArticle,
  saveTenantReel,
  type TenantArticleRow,
  type TenantReelRow,
} from "./tenant-content-actions";

const INPUT =
  "rounded-lg border border-white/10 bg-[#10100f] px-3 py-2 text-sm outline-none focus:border-[#d6ad56]/60";

export default function TenantContentPanel({ tenantId }: { tenantId: string }) {
  const [tab, setTab] = useState<"articles" | "reels">("articles");
  const [articles, setArticles] = useState<TenantArticleRow[]>([]);
  const [reels, setReels] = useState<TenantReelRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [articleTitle, setArticleTitle] = useState("");
  const [articleContent, setArticleContent] = useState("");
  const [articleCover, setArticleCover] = useState("");
  const [reelTitle, setReelTitle] = useState("");
  const [reelUrl, setReelUrl] = useState("");
  const [reelCaption, setReelCaption] = useState("");
  const [brief, setBrief] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [articleRows, reelRows] = await Promise.all([
        listTenantArticles(tenantId),
        listTenantReels(tenantId),
      ]);
      setArticles(articleRows);
      setReels(reelRows);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "خواندن محتوا انجام نشد.");
    } finally {
      setLoading(false);
    }
  }, [tenantId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const draftWithAi = useCallback(async () => {
    if (!brief.trim() || drafting) return;
    setDrafting(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch("/api/master/ai/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenantId,
          section: tab === "articles" ? "article" : "reel",
          brief: brief.trim(),
        }),
      });
      const data = (await response.json()) as { content?: string; error?: string };
      if (!response.ok || !data.content) throw new Error(data.error ?? "تولید محتوا انجام نشد.");
      if (tab === "articles") {
        const titleMatch = data.content.match(/تیتر[:：]\s*(.+)/);
        if (titleMatch) setArticleTitle(titleMatch[1].trim().slice(0, 200));
        setArticleContent(data.content);
      } else {
        const titleMatch = data.content.match(/تیتر ریلز[:：]\s*(.+)/);
        if (titleMatch) setReelTitle(titleMatch[1].trim().slice(0, 200));
        setReelCaption(data.content);
      }
      setNotice("پیش‌نویس با هوش مصنوعی ساخته شد؛ بازبینی کنید و ذخیره بزنید.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "تولید محتوا انجام نشد.");
    } finally {
      setDrafting(false);
    }
  }, [brief, drafting, tab, tenantId]);

  const saveArticle = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const result = await saveTenantArticle({
        tenantId,
        title: articleTitle,
        content: articleContent,
        coverImage: articleCover,
      });
      if (result.error) throw new Error(result.error);
      setArticles(result.articles ?? []);
      setArticleTitle("");
      setArticleContent("");
      setArticleCover("");
      setBrief("");
      setNotice("مقاله ذخیره شد و روی سایت فروشگاه نمایش داده می‌شود.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "ذخیرهٔ مقاله انجام نشد.");
    } finally {
      setSaving(false);
    }
  }, [articleContent, articleCover, articleTitle, saving, tenantId]);

  const saveReel = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const result = await saveTenantReel({
        tenantId,
        title: reelTitle,
        videoUrl: reelUrl,
        caption: reelCaption,
      });
      if (result.error) throw new Error(result.error);
      setReels(result.reels ?? []);
      setReelTitle("");
      setReelUrl("");
      setReelCaption("");
      setBrief("");
      setNotice("ریلز ذخیره شد و روی صفحهٔ ریلز فروشگاه نمایش داده می‌شود.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "ذخیرهٔ ریلز انجام نشد.");
    } finally {
      setSaving(false);
    }
  }, [reelCaption, reelTitle, reelUrl, saving, tenantId]);

  return (
    <section className="rounded-xl border border-white/[0.08] p-4 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#e5e0d4]">مقالات و ریلز این فروشگاه</h3>
        <div className="flex gap-1 rounded-lg border border-white/10 p-1 text-xs">
          {(["articles", "reels"] as const).map((item) => (
            <button
              className={
                tab === item
                  ? "rounded-md bg-[#d6ad56] px-3 py-1 font-semibold text-[#141310]"
                  : "rounded-md px-3 py-1 text-[#b8b4a8]"
              }
              key={item}
              onClick={() => setTab(item)}
              type="button"
            >
              {item === "articles" ? "مقالات" : "ریلز"}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 rounded-lg border border-white/[0.07] bg-[#10100f] p-3">
        <p className="text-xs text-[#a9a69a]">تولید پیش‌نویس با هوش مصنوعی</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            className={`${INPUT} min-w-56 flex-1`}
            onChange={(event) => setBrief(event.target.value)}
            placeholder={tab === "articles" ? "موضوع مقاله…" : "ایدهٔ ریلز…"}
            value={brief}
          />
          <button
            className="rounded-lg border border-[#d6ad56]/30 bg-[#d6ad56]/10 px-3 py-2 text-xs text-[#e2c16d] disabled:opacity-50"
            disabled={drafting || !brief.trim()}
            onClick={() => void draftWithAi()}
            type="button"
          >
            {drafting ? "در حال تولید…" : "✦ تولید پیش‌نویس"}
          </button>
        </div>
      </div>

      {error ? (
        <p className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-300" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-xs text-emerald-300">
          {notice}
        </p>
      ) : null}

      {tab === "articles" ? (
        <div className="mt-3 space-y-3">
          <input
            className={`${INPUT} w-full`}
            maxLength={200}
            onChange={(event) => setArticleTitle(event.target.value)}
            placeholder="عنوان مقاله"
            value={articleTitle}
          />
          <textarea
            className={`${INPUT} min-h-32 w-full leading-7`}
            onChange={(event) => setArticleContent(event.target.value)}
            placeholder="متن مقاله…"
            value={articleContent}
          />
          <div className="flex flex-wrap gap-2">
            <input
              className={`${INPUT} min-w-56 flex-1`}
              dir="ltr"
              onChange={(event) => setArticleCover(event.target.value)}
              placeholder="لینک تصویر کاور (اختیاری)"
              value={articleCover}
            />
            <button
              className="rounded-lg bg-[#d6ad56] px-4 py-2 text-xs font-semibold text-[#141310] disabled:opacity-50"
              disabled={saving || !articleTitle.trim() || !articleContent.trim()}
              onClick={() => void saveArticle()}
              type="button"
            >
              {saving ? "…" : "ذخیرهٔ مقاله"}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-3 space-y-3">
          <input
            className={`${INPUT} w-full`}
            maxLength={200}
            onChange={(event) => setReelTitle(event.target.value)}
            placeholder="عنوان ریلز"
            value={reelTitle}
          />
          <input
            className={`${INPUT} w-full`}
            dir="ltr"
            onChange={(event) => setReelUrl(event.target.value)}
            placeholder="https://example.com/video.mp4"
            value={reelUrl}
          />
          <textarea
            className={`${INPUT} min-h-24 w-full leading-7`}
            onChange={(event) => setReelCaption(event.target.value)}
            placeholder="توضیح ریلز"
            value={reelCaption}
          />
          <button
            className="rounded-lg bg-[#d6ad56] px-4 py-2 text-xs font-semibold text-[#141310] disabled:opacity-50"
            disabled={saving || !reelTitle.trim() || !reelUrl.trim()}
            onClick={() => void saveReel()}
            type="button"
          >
            {saving ? "…" : "ذخیرهٔ ریلز"}
          </button>
        </div>
      )}

      <div className="mt-4">
        <p className="mb-2 text-xs text-[#c5c1b6]">
          {tab === "articles" ? `مقالات (${articles.length})` : `ریلز (${reels.length})`}
        </p>
        {loading ? <p className="text-xs text-[#8b897f]">در حال خواندن…</p> : null}
        <ul className="space-y-1">
          {tab === "articles"
            ? articles.map((article) => (
                <li
                  className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-[#10100f] px-2 py-1.5 text-xs"
                  key={article.id}
                >
                  <span className="flex-1 truncate text-[#e8e3d6]">{article.title}</span>
                  <span className="text-[10px] text-[#77766e]">{article.isPublished ? "منتشرشده" : "پیش‌نویس"}</span>
                  <button
                    className="rounded border border-red-400/30 px-2 py-1 text-[11px] text-red-300"
                    onClick={() => {
                      void deleteTenantArticle(tenantId, article.id).then((result) => {
                        if (result.articles) setArticles(result.articles);
                      });
                    }}
                    type="button"
                  >
                    حذف
                  </button>
                </li>
              ))
            : reels.map((reel) => (
                <li
                  className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-[#10100f] px-2 py-1.5 text-xs"
                  key={reel.id}
                >
                  <span className="flex-1 truncate text-[#e8e3d6]">{reel.title}</span>
                  <a
                    className="text-[10px] text-[#d6ad56] underline-offset-4 hover:underline"
                    href={reel.videoUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    ویدیو
                  </a>
                  <button
                    className="rounded border border-red-400/30 px-2 py-1 text-[11px] text-red-300"
                    onClick={() => {
                      void deleteTenantReel(tenantId, reel.id).then((result) => {
                        if (result.reels) setReels(result.reels);
                      });
                    }}
                    type="button"
                  >
                    حذف
                  </button>
                </li>
              ))}
        </ul>
      </div>
    </section>
  );
}
