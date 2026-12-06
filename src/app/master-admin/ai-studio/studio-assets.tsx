"use client";

import { useState } from "react";
import { BTN, CARD, GHOST, INPUT, LABEL, type StudioState, type TabProps } from "./studio-kit";

export default function StudioAssets({
  tab,
  state,
  busy,
  post,
  reload,
  onNotice,
  onError,
}: TabProps & { tab: "media" | "code"; state: StudioState }) {
  if (tab === "code") {
    return <CodeTab busy={busy} post={post} reload={reload} onNotice={onNotice} onError={onError} />;
  }
  return (
    <MediaTab
      assets={state.media}
      busy={busy}
      post={post}
      reload={reload}
      onNotice={onNotice}
      onError={onError}
    />
  );
}

function MediaTab({
  assets,
  busy,
  post,
  reload,
  onNotice,
  onError,
}: TabProps & { assets: StudioState["media"] }) {
  const [kind, setKind] = useState("image");
  const [prompt, setPrompt] = useState("");

  async function generate() {
    try {
      if (kind === "gif" || kind === "video") {
        const data = await post({
          action: "storyboard",
          brief: `${prompt}. بستهٔ سناریوی ${kind === "gif" ? "گیف" : "ویدئو"} بده: ۴ تا ۶ صحنه، متن روی تصویر، حرکت دوربین و پرامپت تصویر هر صحنه.`,
        });
        const draft = (data.draft as { content?: string } | undefined)?.content ?? "";
        await post({
          action: "save-change",
          kind: "media",
          title: `بستهٔ سناریوی ${kind}`,
          summary: prompt.slice(0, 200),
          payload: { description: draft },
        });
        onNotice("بستهٔ سناریو ثبت شد و در تب تأیید قابل مشاهده است.");
      } else {
        await post({ action: "generate-media", kind, prompt });
        onNotice("فایل تولید و در Supabase Storage ذخیره شد.");
      }
      await reload();
    } catch (error) {
      onError(error);
    }
  }

  async function useAsLogo(url: string) {
    try {
      await post({
        action: "save-change",
        kind: "media",
        title: "تغییر لوگوی فروشگاه",
        summary: "لوگوی تولیدشده با هوش مصنوعی",
        payload: { logoUrl: url },
      });
      onNotice("لوگو ثبت شد؛ بعد از تأیید روی سایت اعمال می‌شود.");
      await reload();
    } catch (error) {
      onError(error);
    }
  }

  return (
    <div className="space-y-4">
      <div className={CARD}>
        <p className="text-sm font-semibold">تولید رسانه</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
          <div>
            <label className={LABEL}>نوع</label>
            <select className={INPUT} onChange={(event) => setKind(event.target.value)} value={kind}>
              <option value="image">تصویر</option>
              <option value="logo">لوگو</option>
              <option value="gif">گیف (بستهٔ سناریو)</option>
              <option value="video">ویدئو (بستهٔ سناریو)</option>
            </select>
          </div>
          <div>
            <label className={LABEL}>توضیح</label>
            <input
              className={INPUT}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="انگشتر طلای دست‌ساز روی مخمل تیره، نور گرم"
              value={prompt}
            />
          </div>
        </div>
        <button
          className={`${BTN} mt-3`}
          disabled={!prompt.trim() || busy !== ""}
          onClick={() => void generate()}
          type="button"
        >
          {busy ? "در حال تولید…" : "تولید"}
        </button>
        <p className="mt-2 text-[10px] leading-5 text-[#77766e]">
          تصویر و لوگو با کلید OpenAI یا Google ساخته می‌شود. گیف و ویدئو فعلاً به شکل بستهٔ سناریو ثبت می‌شوند.
        </p>
      </div>

      <div className={CARD}>
        <p className="text-sm font-semibold">فایل‌های تولیدشده</p>
        {assets.length === 0 ? (
          <p className="mt-2 text-xs text-[#8d8a7e]">هنوز فایلی ساخته نشده است.</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {assets.map((asset) => (
              <figure
                className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#10100f]"
                key={asset.id}
              >
                {asset.url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img alt={asset.prompt} className="h-36 w-full object-cover" src={asset.url} />
                ) : null}
                <figcaption className="space-y-2 p-2.5">
                  <p className="line-clamp-2 text-[10px] leading-4 text-[#8d8a7e]">{asset.prompt}</p>
                  {asset.url ? (
                    <button className={GHOST} onClick={() => void useAsLogo(asset.url)} type="button">
                      استفاده به‌عنوان لوگو
                    </button>
                  ) : null}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CodeTab({ busy, post, reload, onNotice, onError }: TabProps) {
  const [brief, setBrief] = useState("");
  const [patch, setPatch] = useState("");

  async function generate() {
    try {
      const data = await post({ action: "generate-code", brief });
      setPatch(typeof data.patch === "string" ? data.patch : "");
      onNotice("پچ تولید شد؛ بازبینی کنید و برای بایگانی ثبت کنید.");
    } catch (error) {
      onError(error);
    }
  }

  async function save() {
    if (!patch.trim()) return;
    try {
      await post({
        action: "save-change",
        kind: "code",
        title: "پچ کد پیشنهادی هوش مصنوعی",
        summary: brief.slice(0, 300),
        payload: { description: patch },
      });
      onNotice("پچ ثبت شد؛ اعمال روی مخزن دستی و بعد از تأیید شما انجام می‌شود.");
      await reload();
    } catch (error) {
      onError(error);
    }
  }

  function download() {
    const blob = new Blob([patch], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "ai-studio.patch.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className={CARD}>
        <p className="text-sm font-semibold">تغییر ساختار سایت</p>
        <p className="mt-1 text-[11px] leading-5 text-[#8d8a7e]">
          خروجی یک پچ متنی با مسیر فایل است؛ هیچ تغییری خودکار روی مخزن اعمال نمی‌شود.
        </p>
        <textarea
          className={`${INPUT} mt-3 min-h-24`}
          onChange={(event) => setBrief(event.target.value)}
          placeholder="مثلاً: در فوتر لینک اینستاگرام اضافه شود و نقشهٔ صفحه تماس بزرگ‌تر شود"
          value={brief}
        />
        <button
          className={`${BTN} mt-3`}
          disabled={!brief.trim() || busy === "generate-code"}
          onClick={() => void generate()}
          type="button"
        >
          {busy === "generate-code" ? "در حال تولید…" : "تولید پچ"}
        </button>
      </div>

      <div className={CARD}>
        <p className="text-sm font-semibold">پچ پیشنهادی</p>
        <textarea
          className={`${INPUT} mt-2 min-h-64 font-mono text-xs leading-6`}
          dir="ltr"
          onChange={(event) => setPatch(event.target.value)}
          value={patch}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <button className={BTN} disabled={!patch.trim()} onClick={() => void save()} type="button">
            ثبت برای تأیید
          </button>
          <button className={GHOST} disabled={!patch.trim()} onClick={download} type="button">
            دانلود پچ
          </button>
        </div>
      </div>
    </div>
  );
}
