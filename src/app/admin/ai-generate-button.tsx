"use client";

import { useState } from "react";

export default function AiGenerateButton({
  targetName,
  sourceNames = [],
  label = "تولید با هوش مصنوعی",
  instruction,
  kind = "general",
}: {
  targetName: string;
  sourceNames?: string[];
  label?: string;
  instruction: string;
  kind?: "general" | "product" | "article" | "reel";
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function generate(event: React.MouseEvent<HTMLButtonElement>) {
    const form = event.currentTarget.form;
    const target = form?.elements.namedItem(targetName);
    if (
      !(target instanceof HTMLTextAreaElement) &&
      !(target instanceof HTMLInputElement)
    ) {
      setError("فیلد مقصد پیدا نشد.");
      return;
    }
    const context = sourceNames
      .map((name) => {
        const input = form?.elements.namedItem(name);
        const value =
          input instanceof HTMLInputElement ||
          input instanceof HTMLTextAreaElement
            ? input.value.trim()
            : "";
        return value ? `${name}: ${value}` : "";
      })
      .filter(Boolean)
      .join("\n");
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: `${instruction}\nاطلاعات ورودی:\n${context || "اطلاعاتی وارد نشده است."}${target.value.trim() ? `\nمتن فعلی:\n${target.value.trim()}` : ""}`,
          kind,
        }),
      });
      const data = (await response.json()) as { content?: string; error?: string };
      if (!response.ok || !data.content) {
        throw new Error(data.error || "تولید متن انجام نشد.");
      }
      target.value = data.content;
      target.dispatchEvent(new Event("input", { bubbles: true }));
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "تولید متن انجام نشد.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <span className="mt-2 inline-flex flex-col items-start gap-1">
      <button
        className="rounded-lg border border-[#d6ad56]/30 bg-[#d6ad56]/10 px-3 py-2 text-xs text-[#e2c16d] transition hover:bg-[#d6ad56]/15 disabled:opacity-50"
        disabled={pending}
        onClick={(event) => void generate(event)}
        type="button"
      >
        {pending ? "🛠️ در حال تولید…" : `✦ ${label}`}
      </button>
      {error ? (
        <span className="text-xs text-red-300" role="alert">
          {error}
        </span>
      ) : null}
    </span>
  );
}
