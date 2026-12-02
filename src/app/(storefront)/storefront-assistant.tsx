"use client";

import { useEffect, useRef, useState } from "react";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

export default function StorefrontAssistant({
  tenantId,
  storeName,
}: {
  tenantId: string;
  storeName: string;
}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [value, setValue] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const conversationRef = useRef<string | null>(null);
  const visitorRef = useRef("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const visitorKey = `store-ai-visitor:${tenantId}`;
    const conversationKey = `store-ai-conversation:${tenantId}`;
    let visitor = localStorage.getItem(visitorKey);
    if (!visitor) {
      visitor = crypto.randomUUID();
      localStorage.setItem(visitorKey, visitor);
    }
    visitorRef.current = visitor;
    conversationRef.current = localStorage.getItem(conversationKey);
    const params = new URLSearchParams({
      tenant: tenantId,
      visitor,
    });
    if (conversationRef.current) {
      params.set("conversation", conversationRef.current);
    }
    fetch(`/api/ai/chat?${params}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { conversationId?: string | null; messages?: Message[] } | null) => {
        if (data?.conversationId) {
          conversationRef.current = data.conversationId;
          localStorage.setItem(conversationKey, data.conversationId);
        }
        if (data?.messages) setMessages(data.messages);
      })
      .catch(() => undefined);
  }, [tenantId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pending]);

  async function send() {
    const content = value.trim();
    if (!content || pending) return;
    setPending(true);
    setError("");
    setValue("");
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", content },
    ]);
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tenant: tenantId,
          visitorId: visitorRef.current,
          conversationId: conversationRef.current,
          message: content,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        conversationId?: string;
        message?: Message;
      };
      if (!response.ok || !data.message) throw new Error(data.error || "خطا");
      conversationRef.current = data.conversationId ?? null;
      if (data.conversationId) {
        localStorage.setItem(
          `store-ai-conversation:${tenantId}`,
          data.conversationId,
        );
      }
      setMessages((current) => [...current, data.message!]);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "ارسال پیام انجام نشد.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed bottom-5 left-5 z-50 flex flex-col items-start gap-3">
      {open ? (
        <section
          aria-label="دستیار فروشگاه"
          className="flex h-[min(32rem,75vh)] w-[min(23rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#151514] text-[#f5f2e9] shadow-2xl"
        >
          <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
            <div>
              <p className="text-sm font-semibold">دستیار {storeName}</p>
              <p className="text-xs text-white/50">پاسخ سریع درباره فروشگاه</p>
            </div>
            <button
              aria-label="بستن دستیار"
              className="rounded-lg px-2 py-1 text-xl text-white/60 hover:bg-white/5"
              onClick={() => setOpen(false)}
              type="button"
            >
              ×
            </button>
          </header>
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
            {!messages.length ? (
              <p className="rounded-xl bg-white/5 p-3 leading-6 text-white/65">
                سلام! می‌توانید درباره محصولات و خدمات فروشگاه سؤال بپرسید.
              </p>
            ) : null}
            {messages.map((item) => (
              <p
                className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3 py-2 leading-6 ${
                  item.role === "user"
                    ? "mr-auto bg-[#d6ad56] text-[#20190c]"
                    : "ml-auto bg-white/[0.07]"
                }`}
                key={item.id}
              >
                {item.content}
              </p>
            ))}
            {pending ? (
              <p className="ml-auto rounded-2xl bg-white/[0.07] px-3 py-2 text-white/50">
                در حال نوشتن…
              </p>
            ) : null}
            <div ref={endRef} />
          </div>
          {error ? (
            <p className="px-4 pb-2 text-xs text-red-300" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex gap-2 border-t border-white/10 p-3">
            <input
              aria-label="پیام شما"
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-[#d6ad56]/50"
              disabled={pending}
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void send();
              }}
              placeholder="سؤال خود را بنویسید…"
              value={value}
            />
            <button
              className="rounded-xl bg-[#d6ad56] px-3 py-2 text-sm font-semibold text-[#20190c] disabled:opacity-50"
              disabled={pending || !value.trim()}
              onClick={() => void send()}
              type="button"
            >
              ارسال
            </button>
          </div>
        </section>
      ) : null}
      <button
        aria-expanded={open}
        className="flex h-14 w-14 items-center justify-center rounded-full border border-[#e2c16d]/40 bg-[#d6ad56] text-2xl text-[#20190c] shadow-xl transition hover:scale-105"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        ✦
      </button>
    </div>
  );
}
