"use client";

import { useState } from "react";
import { readInstagramPage, saveInstagramArticle } from "./actions";

type Task = "analyze" | "article" | "reel";

const TASK_PROMPTS: Record<Task, string> = {
  analyze:
    "این متن از پیج اینستاگرام یک فروشگاه است. موضوع‌های اصلی، لحن، مخاطب، قالب محتوا و پنج ایدهٔ محتوای تازه را کوتاه و فهرست‌وار تحلیل کن. اطلاعات قطعی را حدس نزن.",
  article:
    "بر اساس مطالب این پیج، یک مقالهٔ فارسی قابل انتشار بنویس. ساختار: عنوان، مقدمه، چند بخش با تیتر Markdown، جمع‌بندی. قیمت، موجودی و ادعای نامطمئن ننویس.",
  reel:
    "بر اساس مطالب این پیج یک ریلز بساز. بخش‌ها: عنوان، سه قلاب شروع، سناریوی صحنه‌به‌صحنه با زمان برای ویدیوی عمودی ۹:۱۶، متن کوتاه روی ویدیو، کپشن و هشتگ. کوتاه و قابل اجرا بنویس.",
};

export default function InstagramAnalyzer({
  defaultAddress,
}: {
  defaultAddress: string;
}) {
  const [address, setAddress] = useState(defaultAddress);
  const [reading, setReading] = useState(false);
  const [readError, setReadError] = useState("");
  const [snapshot, setSnapshot] = useState<{
    username: string;
    profileUrl: string;
    text: string;
    images: string[];
    postCount: number;
    source: "profile" | "reader";
  } | null>(null);
  const [output, setOutput] = useState("");
  const [title, setTitle] = useState("");
  const [running, setRunning] = useState<Task | null>(null);
  const [outputError, setOutputError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  async function read() {
    setReading(true);
    setReadError("");
    setSaveMessage("");
    try {
      const result = await readInstagramPage({ address });
      if (!result.ok) {
        setSnapshot(null);
        setReadError(result.error);
        return;
      }
      setSnapshot({
        username: result.username,
        profileUrl: result.profileUrl,
        text: result.text,
        images: result.images,
        postCount: result.posts.length,
        source: result.source,
      });
    } catch (error) {
      setReadError(
        error instanceof Error ? error.message : "خواندن پیج ناموفق بود.",
      );
    } finally {
      setReading(false);
    }
  }

  async function run(task: Task) {
    if (!snapshot) return;
    setRunning(task);
    setOutputError("");
    setSaveMessage("");
    try {
      const response = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: task === "analyze" ? "general" : task,
          prompt: `${TASK_PROMPTS[task]}\n\nمتن پیج @${snapshot.username}:\n${snapshot.text}`,
        }),
      });
      const data = (await response.json()) as { content?: string; error?: string };
      if (!response.ok || !data.content) {
        throw new Error(data.error || "تولید متن انجام نشد.");
      }
      setOutput(data.content);
      if (task === "article" && !title.trim()) {
        const firstLine = data.content
          .split("\n")
          .map((line) => line.replace(/^#+\s*/, "").trim())
          .find(Boolean);
        if (firstLine) setTitle(firstLine.slice(0, 180));
      }
    } catch (error) {
      setOutputError(
        error instanceof Error ? error.message : "تولید متن انجام نشد.",
      );
    } finally {
      setRunning(null);
    }
  }

  async function save() {
    setSaving(true);
    setSaveMessage("");
    try {
      const result = await saveInstagramArticle({ title, content: output });
      setSaveMessage(result.message);
    } catch (error) {
      setSaveMessage(
        error instanceof Error ? error.message : "ذخیره مقاله ناموفق بود.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-6 space-y-5">
      <section className="rounded-2xl border border-white/[0.08] bg-[#171716] p-5">
        <label className="text-xs text-[#aaa79b]">
          آدرس یا شناسهٔ پیج اینستاگرام
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input
              className={inputClass}
              dir="ltr"
              onChange={(event) => setAddress(event.target.value)}
              placeholder="@shopname یا https://instagram.com/shopname"
              value={address}
            />
            <button
              className="h-11 shrink-0 rounded-xl bg-[#d6ad56] px-4 text-sm font-semibold text-[#211a0d] disabled:opacity-60"
              disabled={reading || !address.trim()}
              onClick={() => void read()}
              type="button"
            >
              {reading ? "در حال خواندن…" : "خواندن پیج"}
            </button>
          </div>
        </label>
        {defaultAddress ? null : (
          <p className="mt-2 text-[11px] leading-5 text-[#77766e]">
            آدرس اینستاگرام در «تنظیمات فروشگاه» خالی است. اگر آنجا ذخیره کنی، این
            فیلد خودکار پر می‌شود.
          </p>
        )}
        {readError ? (
          <p className="mt-3 text-sm text-red-300" role="alert">
            {readError}
          </p>
        ) : null}
        {snapshot ? (
          <div className="mt-4 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.04] p-3">
            <p className="text-xs text-emerald-200">
              پیج{" "}
              <span dir="ltr" className="font-mono">
                @{snapshot.username}
              </span>{" "}
              خوانده شد؛ {snapshot.postCount.toLocaleString("fa-IR")} مطلب و{" "}
              {snapshot.text.length.toLocaleString("fa-IR")} نویسه متن.
            </p>
            <details className="mt-2">
              <summary className="cursor-pointer text-[11px] text-[#aaa79b]">
                دیدن متن خوانده‌شده
              </summary>
              <pre
                className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-black/30 p-3 text-[11px] leading-5 text-[#bdb9ad]"
                dir="auto"
              >
                {snapshot.text}
              </pre>
            </details>
            {snapshot.images.length ? (
              <p className="mt-2 text-[11px] text-[#8f8c81]">
                {snapshot.images.length.toLocaleString("fa-IR")} تصویر عمومی پیدا شد.
                عکس‌ها فقط برای دیدن هستند؛ برای جلد مقاله از گالری فروشگاه استفاده کن.
              </p>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="rounded-2xl border border-white/[0.08] bg-[#171716] p-5">
        <h2 className="text-sm font-semibold text-[#e9e5db]">ساخت محتوا از این پیج</h2>
        <p className="mt-1 text-xs leading-5 text-[#858378]">
          اول پیج را بخوان، بعد یکی از سه کار را انتخاب کن. متن ساخته‌شده را
          می‌توانی ویرایش کنی و به‌عنوان پیش‌نویس مقاله ذخیره کنی.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            className={secondaryButtonClass}
            disabled={!snapshot || running !== null}
            onClick={() => void run("analyze")}
            type="button"
          >
            {running === "analyze" ? "در حال تحلیل…" : "تحلیل پیج"}
          </button>
          <button
            className={secondaryButtonClass}
            disabled={!snapshot || running !== null}
            onClick={() => void run("article")}
            type="button"
          >
            {running === "article" ? "در حال نوشتن…" : "ساخت مقاله"}
          </button>
          <button
            className={secondaryButtonClass}
            disabled={!snapshot || running !== null}
            onClick={() => void run("reel")}
            type="button"
          >
            {running === "reel" ? "در حال ساخت…" : "ساخت سناریوی ریلز"}
          </button>
        </div>
        {outputError ? (
          <p className="mt-3 text-sm text-red-300" role="alert">
            {outputError}
          </p>
        ) : null}
        <label className="mt-4 block text-xs text-[#aaa79b]">
          متن ساخته‌شده
          <textarea
            className="mt-2 min-h-56 w-full rounded-xl border border-white/10 bg-[#10100f] p-3 text-sm leading-6 text-[#f5f2e9]"
            dir="auto"
            onChange={(event) => setOutput(event.target.value)}
            placeholder="نتیجه اینجا می‌آید."
            rows={10}
            value={output}
          />
        </label>
        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="text-xs text-[#aaa79b]">
            عنوان مقاله
            <input
              className={`${inputClass} mt-2`}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="عنوان پیش‌نویس مقاله"
              value={title}
            />
          </label>
          <button
            className="h-11 rounded-xl border border-[#d6ad56]/30 px-4 text-sm text-[#e2c16d] disabled:opacity-50"
            disabled={saving || !output.trim() || !title.trim()}
            onClick={() => void save()}
            type="button"
          >
            {saving ? "در حال ذخیره…" : "ذخیره پیش‌نویس مقاله"}
          </button>
        </div>
        {saveMessage ? (
          <p className="mt-3 text-sm text-emerald-300" role="status">
            {saveMessage}
          </p>
        ) : null}
        <p className="mt-4 text-[11px] leading-6 text-[#77766e]">
          برای ریلز، فایل ویدیو را در «ریلز و ویدیوها» آپلود کن؛ آن صفحه برش، اندازه و
          لوگو را در مرورگر اعمال می‌کند. متن و سناریوی ساخته‌شده را همان‌جا در کپشن
          بگذار.
        </p>
      </section>
    </div>
  );
}

const inputClass =
  "h-11 w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 text-sm text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60";
const secondaryButtonClass =
  "h-11 rounded-xl border border-[#d6ad56]/30 px-4 text-sm text-[#e2c16d] transition hover:bg-[#d6ad56]/[0.08] disabled:opacity-50";
