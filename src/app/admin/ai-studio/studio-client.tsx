"use client";

import { useRef, useState } from "react";
import {
  blobToDataUrl,
  downloadBlob,
  extractVideoFrame,
  formatBytes,
  prepareImageForAi,
  renderEditedImage,
} from "@/lib/media-tools";
import type { TenantAiCapability } from "@/lib/tenant-ai";

type Tab = "text" | "image" | "video";
type Kind = "product" | "article" | "reel" | "general";

const KINDS: Array<{ id: Kind; label: string; capability: TenantAiCapability }> = [
  { id: "product", label: "توضیح محصول یا خدمت", capability: "products" },
  { id: "article", label: "مقاله و محتوای آموزشی", capability: "articles" },
  { id: "reel", label: "کپشن و سناریوی ریلز", capability: "reels" },
  { id: "general", label: "متن عمومی و اطلاعات فروشگاه", capability: "general_info" },
];

const textPlaceholders: Record<Kind, string> = {
  product: "نام محصول، ویژگی‌ها و مخاطب هدف را بنویس…",
  article: "موضوع مقاله، مخاطب و نکات کلیدی را بنویس…",
  reel: "موضوع ویدیو، مخاطب و لحن مورد نظر را بنویس…",
  general: "چه متنی لازم داری؟ مثلاً پاسخ ساعت کاری، شرایط ارسال یا معرفی خدمات…",
};

export default function AiStudioClient({
  capabilities,
  assistantName,
}: {
  capabilities: TenantAiCapability[];
  assistantName: string;
}) {
  const allowedKinds = KINDS.filter((kind) => capabilities.includes(kind.capability));
  const canText = capabilities.includes("content_text") && allowedKinds.length > 0;
  const canImage = capabilities.includes("image_edit");
  const canVideo = capabilities.includes("video_edit");
  const availableTabs: Tab[] = [
    ...(canText ? (["text"] as Tab[]) : []),
    ...(canImage ? (["image"] as Tab[]) : []),
    ...(canVideo ? (["video"] as Tab[]) : []),
  ];

  const [tab, setTab] = useState<Tab>(availableTabs[0] ?? "text");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState("");

  const [kind, setKind] = useState<Kind>(allowedKinds[0]?.id ?? "general");
  const [textPrompt, setTextPrompt] = useState("");

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [imageInfo, setImageInfo] = useState("");
  const [imageNote, setImageNote] = useState("");
  const [imagePrompt, setImagePrompt] = useState("");
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [square, setSquare] = useState(false);
  const [edited, setEdited] = useState<{ blob: Blob; width: number; height: number } | null>(null);

  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoFrame, setVideoFrame] = useState<{ blob: Blob; dataUrl: string; duration: number; time: number } | null>(null);
  const [videoPrompt, setVideoPrompt] = useState("");

  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  const disabledReason = capabilities.length
    ? ""
    : "هوش مصنوعی این فروشگاه در تنظیمات پنل مادر خاموش است.";

  function resetMessages() {
    setError("");
    setNotice("");
  }

  async function callStudio(payload: Record<string, unknown>) {
    const response = await fetch("/api/ai/studio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await response.json()) as {
      content?: string;
      error?: string;
      imageSkipped?: boolean;
    };
    if (!response.ok || !data.content) {
      throw new Error(data.error || "پاسخ هوش مصنوعی دریافت نشد.");
    }
    return data;
  }

  async function generateText() {
    if (pending || !textPrompt.trim()) return;
    resetMessages();
    setPending(true);
    setResult("");
    try {
      const data = await callStudio({ action: "text", kind, prompt: textPrompt.trim() });
      setResult(data.content ?? "");
      setNotice("متن آماده شد؛ می‌توانی کپی کنی و در فرم محصول، مقاله یا ریلز بچسبانی.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "تولید متن انجام نشد.");
    } finally {
      setPending(false);
    }
  }

  async function pickImage(file: File | null) {
    if (!file) return;
    resetMessages();
    setEdited(null);
    try {
      const prepared = await prepareImageForAi(file);
      setImageFile(prepared.file);
      setImageInfo(
        `ابعاد ${prepared.width}×${prepared.height} · ${formatBytes(prepared.originalBytes)} → ${formatBytes(prepared.bytes)}`,
      );
      if (imagePreview) URL.revokeObjectURL(imagePreview);
      setImagePreview(URL.createObjectURL(prepared.file));
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : "خواندن تصویر ناموفق بود.");
    }
  }

  async function analyzeImage() {
    if (pending || !imageFile) return;
    resetMessages();
    setPending(true);
    setResult("");
    try {
      const dataUrl = await blobToDataUrl(imageFile);
      const data = await callStudio({
        action: "image",
        image: dataUrl,
        prompt: imagePrompt.trim(),
      });
      setResult(data.content ?? "");
      setImageNote(
        data.imageSkipped
          ? "مدل فعال امکان دیدن تصویر را نداشت؛ راهنمای عمومی داده شد."
          : "تحلیل و متن پیشنهادی آماده شد.",
      );
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "تحلیل تصویر انجام نشد.");
    } finally {
      setPending(false);
    }
  }

  async function applyImageEdit() {
    if (!imageFile) return;
    resetMessages();
    try {
      const output = await renderEditedImage(imageFile, {
        brightness,
        contrast,
        saturation,
        square,
      });
      setEdited(output);
      setNotice("نسخهٔ ویرایش‌شده آماده است؛ می‌توانی آن را دانلود و در محصول استفاده کنی.");
    } catch (editError) {
      setError(editError instanceof Error ? editError.message : "ویرایش تصویر انجام نشد.");
    }
  }

  async function pickVideo(file: File | null) {
    if (!file) return;
    resetMessages();
    setVideoFile(file);
    setVideoFrame(null);
    try {
      const frame = await extractVideoFrame(file, 1);
      setVideoFrame({ ...frame, time: 1 });
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : "خواندن ویدیو ناموفق بود.");
    }
  }

  async function changeVideoTime(time: number) {
    if (!videoFile) return;
    resetMessages();
    try {
      const frame = await extractVideoFrame(videoFile, time);
      setVideoFrame({ ...frame, time });
    } catch (frameError) {
      setError(frameError instanceof Error ? frameError.message : "گرفتن کاور ناموفق بود.");
    }
  }

  async function analyzeVideo() {
    if (pending || !videoFrame) return;
    resetMessages();
    setPending(true);
    setResult("");
    try {
      const data = await callStudio({
        action: "video",
        image: videoFrame.dataUrl,
        prompt: videoPrompt.trim(),
      });
      setResult(data.content ?? "");
      setNotice("سناریو و کپشن آماده شد.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "تولید سناریو انجام نشد.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-6">
      {disabledReason ? (
        <p className="rounded-xl border border-red-300/20 bg-red-300/[0.06] p-4 text-sm text-red-200">
          {disabledReason}
        </p>
      ) : null}

      <div
        aria-label="بخش‌های استودیو"
        className="mb-5 grid grid-cols-3 gap-1 rounded-xl border border-white/[0.08] bg-black/20 p-1.5"
        role="tablist"
      >
        {availableTabs.map((item) => (
          <button
            aria-selected={tab === item}
            className={`rounded-lg px-3 py-2.5 text-xs font-medium transition ${
              tab === item
                ? "bg-[#d6ad56] text-[#211a0d]"
                : "text-[#aaa79b] hover:bg-white/[0.06] hover:text-white"
            }`}
            key={item}
            onClick={() => {
              setTab(item);
              resetMessages();
              setResult("");
            }}
            role="tab"
            type="button"
          >
            {item === "text" ? "متن و محتوا" : item === "image" ? "ویرایش تصویر" : "ویدیو و ریلز"}
          </button>
        ))}
      </div>

      {tab === "text" ? (
        <section className="rounded-2xl border border-white/[0.08] bg-[#171716] p-5">
          <label className="block text-xs text-[#aaa79b]">
            نوع محتوا
            <select
              className={inputClass}
              onChange={(event) => setKind(event.target.value as Kind)}
              value={kind}
            >
              {allowedKinds.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
          <label className="mt-4 block text-xs text-[#aaa79b]">
            توضیح درخواست
            <textarea
              className={`${inputClass} min-h-28 py-3 leading-7`}
              onChange={(event) => setTextPrompt(event.target.value)}
              placeholder={textPlaceholders[kind]}
              value={textPrompt}
            />
          </label>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              className={primaryButton}
              disabled={pending || !textPrompt.trim()}
              onClick={() => void generateText()}
              type="button"
            >
              {pending ? "🛠️ در حال تولید…" : `✦ تولید با ${assistantName || "هوش مصنوعی"}`}
            </button>
            <span className="text-[11px] text-[#8b897f]">
              خروجی آمادهٔ کپی است و خودکار جایی ذخیره نمی‌شود.
            </span>
          </div>
        </section>
      ) : null}

      {tab === "image" ? (
        <section className="rounded-2xl border border-white/[0.08] bg-[#171716] p-5">
          <div className="grid gap-5 lg:grid-cols-2">
            <div>
              <input
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => void pickImage(event.target.files?.[0] ?? null)}
                ref={imageInputRef}
                type="file"
              />
              <button
                className={secondaryButton}
                onClick={() => imageInputRef.current?.click()}
                type="button"
              >
                انتخاب تصویر
              </button>
              {imagePreview ? (
                <div className="mt-3 overflow-hidden rounded-xl border border-white/10 bg-black/30">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img alt="پیش‌نمایش تصویر" className="max-h-64 w-full object-contain" src={imagePreview} />
                </div>
              ) : null}
              {imageInfo ? <p className="mt-2 text-[11px] text-[#8b897f]">{imageInfo}</p> : null}
            </div>
            <div className="space-y-3">
              <Slider label="روشنایی" max={160} min={50} onChange={setBrightness} value={brightness} />
              <Slider label="کنتراست" max={180} min={50} onChange={setContrast} value={contrast} />
              <Slider label="اشباع رنگ" max={180} min={0} onChange={setSaturation} value={saturation} />
              <label className="flex items-center gap-2 text-xs text-[#c5c1b6]">
                <input checked={square} onChange={(event) => setSquare(event.target.checked)} type="checkbox" />
                برش مربعی (مناسب کاور محصول)
              </label>
              <div className="flex flex-wrap gap-2">
                <button className={primaryButton} disabled={!imageFile} onClick={() => void applyImageEdit()} type="button">
                  اعمال ویرایش
                </button>
                {edited ? (
                  <button
                    className={secondaryButton}
                    onClick={() => downloadBlob(edited.blob, `edited-${Date.now()}.jpg`)}
                    type="button"
                  >
                    دانلود نسخهٔ {edited.width}×{edited.height}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
          <div className="mt-5 rounded-xl border border-white/[0.07] bg-black/20 p-4">
            <p className="text-xs font-semibold text-[#e2c16d]">تحلیل و متن پیشنهادی هوش مصنوعی</p>
            <p className="mt-1 text-[11px] leading-5 text-[#8b897f]">
              تشخیص موضوع تصویر، اصلاح پیشنهادی، متن جایگزین و کپشن آماده.
            </p>
            <textarea
              className={`${inputClass} mt-3 min-h-20 py-3 leading-7`}
              onChange={(event) => setImagePrompt(event.target.value)}
              placeholder="اگر کاربرد خاصی مد نظر است بنویس؛ مثلاً «کاور محصول، پس‌زمینه روشن»"
              value={imagePrompt}
            />
            <button
              className={`${primaryButton} mt-3`}
              disabled={pending || !imageFile}
              onClick={() => void analyzeImage()}
              type="button"
            >
              {pending ? "در حال تحلیل…" : "تحلیل تصویر"}
            </button>
            {imageNote ? <p className="mt-2 text-[11px] text-amber-200">{imageNote}</p> : null}
          </div>
        </section>
      ) : null}

      {tab === "video" ? (
        <section className="rounded-2xl border border-white/[0.08] bg-[#171716] p-5">
          <input
            accept="video/mp4,video/webm,video/quicktime"
            className="hidden"
            onChange={(event) => void pickVideo(event.target.files?.[0] ?? null)}
            ref={videoInputRef}
            type="file"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button className={secondaryButton} onClick={() => videoInputRef.current?.click()} type="button">
              انتخاب ویدیو
            </button>
            {videoFile ? (
              <span className="text-[11px] text-[#8b897f]">
                {videoFile.name} · {formatBytes(videoFile.size)}
              </span>
            ) : null}
          </div>
          {videoFrame ? (
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <div>
                <div className="overflow-hidden rounded-xl border border-white/10 bg-black/30">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img alt="کاور ویدیو" className="max-h-64 w-full object-contain" src={videoFrame.dataUrl} />
                </div>
                <div className="mt-3">
                  <Slider
                    label={`زمان کاور (${videoFrame.time.toFixed(1)} ثانیه)`}
                    max={Math.max(1, Math.round(videoFrame.duration || 10))}
                    min={0}
                    onChange={(value) => {
                      setVideoFrame((current) => (current ? { ...current, time: value } : current));
                    }}
                    onCommit={(value) => void changeVideoTime(value)}
                    step={0.5}
                    value={videoFrame.time}
                  />
                </div>
                <button
                  className={`${secondaryButton} mt-2`}
                  onClick={() => downloadBlob(videoFrame.blob, `cover-${Date.now()}.jpg`)}
                  type="button"
                >
                  دانلود کاور
                </button>
              </div>
              <div>
                <p className="text-xs font-semibold text-[#e2c16d]">سناریو، قلاب و کپشن</p>
                <textarea
                  className={`${inputClass} mt-2 min-h-24 py-3 leading-7`}
                  onChange={(event) => setVideoPrompt(event.target.value)}
                  placeholder="موضوع ویدیو و مخاطب را بنویس…"
                  value={videoPrompt}
                />
                <button
                  className={`${primaryButton} mt-3`}
                  disabled={pending}
                  onClick={() => void analyzeVideo()}
                  type="button"
                >
                  {pending ? "🛠️ در حال تولید…" : "تولید سناریو و کپشن"}
                </button>
              </div>
            </div>
          ) : videoFile ? (
            <p className="mt-3 text-xs text-[#8b897f]">در حال خواندن ویدیو…</p>
          ) : null}
        </section>
      ) : null}

      {error ? <p className="mt-4 text-xs text-red-300" role="alert">{error}</p> : null}
      {notice ? <p className="mt-4 text-xs text-emerald-300" role="status">{notice}</p> : null}

      {result ? (
        <section className="mt-5 rounded-2xl border border-[#d6ad56]/25 bg-[#d6ad56]/[0.04] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#e2c16d]">خروجی هوش مصنوعی</p>
            <button
              className={secondaryButton}
              onClick={() => void navigator.clipboard.writeText(result)}
              type="button"
            >
              کپی متن
            </button>
          </div>
          <div className="mt-3 whitespace-pre-wrap text-sm leading-7 text-[#e5e0d4]">{result}</div>
        </section>
      ) : null}

      {!availableTabs.length && !disabledReason ? (
        <p className="mt-4 text-xs text-[#8b897f]">
          هیچ قابلیتی برای این فروشگاه فعال نیست؛ در پنل مادر بخش «هوش مصنوعی» را
          بررسی کنید.
        </p>
      ) : null}
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
}) {
  return (
    <label className="block text-xs text-[#aaa79b]">
      {label}
      <input
        className="mt-2 w-full accent-[#d6ad56]"
        max={max}
        min={min}
        onChange={(event) => onChange(Number(event.target.value))}
        onMouseUp={onCommit ? (event) => onCommit(Number(event.currentTarget.value)) : undefined}
        onTouchEnd={onCommit ? (event) => onCommit(Number(event.currentTarget.value)) : undefined}
        step={step}
        type="range"
        value={value}
      />
    </label>
  );
}

const inputClass =
  "mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#10100f] px-3 text-xs text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60";
const primaryButton =
  "rounded-xl bg-[#d6ad56] px-4 py-2 text-xs font-semibold text-[#211a0d] disabled:opacity-50";
const secondaryButton =
  "rounded-xl border border-[#d6ad56]/30 px-4 py-2 text-xs text-[#e2c16d] hover:bg-[#d6ad56]/10 disabled:opacity-50";
