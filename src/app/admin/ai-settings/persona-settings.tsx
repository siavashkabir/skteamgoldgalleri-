"use client";

import { useEffect, useState } from "react";

export default function PersonaSettings() {
  const [mode, setMode] = useState("site");
  const [allowedTopics, setAllowedTopics] = useState("");
  const [customPrompt, setCustomPrompt] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/ai/settings")
      .then((response) => response.ok ? response.json() : null)
      .then((data) => {
        if (!data) return;
        setMode(data.mode);
        setAllowedTopics(data.allowedTopics || "");
        setCustomPrompt(data.customPrompt || "");
      })
      .catch(() => undefined);
  }, []);

  async function save() {
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/ai/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, allowedTopics, customPrompt }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ذخیره تنظیمات ناموفق بود.");
      setMessage("تنظیمات شخصیت دستیار ذخیره شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ذخیره تنظیمات ناموفق بود.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mt-7 rounded-2xl border border-white/[0.08] bg-[#171716] p-5">
      <h2 className="font-semibold">شخصیت و حوزه پاسخگویی دستیار</h2>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <label className="text-xs text-[#aaa79b]">
          نقش دستیار
          <select
            className="mt-2 h-11 w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 text-sm text-[#f5f2e9]"
            onChange={(event) => setMode(event.target.value)}
            value={mode}
          >
            <option value="site">تخصصی سایت و محصولات</option>
            <option value="secretary">منشی فروشگاه و هماهنگی سفارش</option>
            <option value="general">پاسخ عمومی محدود به موضوعات مجاز</option>
          </select>
        </label>
        <label className="text-xs text-[#aaa79b]">
          موضوعات مجاز (هر مورد در یک خط)
          <textarea
            className="mt-2 min-h-24 w-full rounded-xl border border-white/[0.09] bg-[#10100f] p-3 text-sm leading-6 text-[#f5f2e9]"
            onChange={(event) => setAllowedTopics(event.target.value)}
            placeholder="محصولات&#10;قیمت‌ها&#10;ارسال و زمان تحویل"
            value={allowedTopics}
          />
        </label>
      </div>
      <label className="mt-4 block text-xs text-[#aaa79b]">
        دستورالعمل اختصاصی هوش مصنوعی
        <textarea
          className="mt-2 min-h-28 w-full rounded-xl border border-white/[0.09] bg-[#10100f] p-3 text-sm leading-7 text-[#f5f2e9]"
          onChange={(event) => setCustomPrompt(event.target.value)}
          placeholder="مثلاً همیشه پاسخ‌ها را کوتاه بده، برای خرید لینک سبد خرید پیشنهاد کن، و درباره قیمت‌های قطعی حدس نزن."
          value={customPrompt}
        />
      </label>
      <div className="mt-4 flex items-center gap-3">
        <button
          className="rounded-xl bg-[#d6ad56] px-4 py-2 text-xs font-semibold text-[#211a0d] disabled:opacity-50"
          disabled={pending}
          onClick={() => void save()}
          type="button"
        >
          {pending ? "در حال ذخیره…" : "ذخیره شخصیت"}
        </button>
        {message ? <p className="text-xs text-[#d6ad56]" role="status">{message}</p> : null}
      </div>
    </section>
  );
}
