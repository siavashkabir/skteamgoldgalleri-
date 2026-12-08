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
  const [canRetry, setCanRetry] = useState(false);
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

  async function requestReply(content: string) {
    if (pending) return;
    setPending(true);
    setCanRetry(false);
    setError("");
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
      setCanRetry(true);
      setError(
        requestError instanceof Error
          ? requestError.message
          : "ارسال پیام انجام نشد.",
      );
    } finally {
      setPending(false);
    }
  }

  async function send() {
    const content = value.trim();
    if (!content || pending) return;
    setValue("");
    setMessages((current) => [
      ...current,
      { id: crypto.randomUUID(), role: "user", content },
    ]);
    await requestReply(content);
  }

  async function retryLast() {
    const lastUser = [...messages].reverse().find((item) => item.role === "user");
    if (!lastUser) return;
    await requestReply(lastUser.content);
  }

  async function resetConversation() {
    if (pending) return;
    setError("");
    try {
      if (conversationRef.current) {
        const response = await fetch("/api/ai/chat", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tenant: tenantId,
            visitorId: visitorRef.current,
            conversationId: conversationRef.current,
          }),
        });
        if (!response.ok) {
          const data = (await response.json()) as { error?: string };
          throw new Error(data.error || "پاک‌کردن گفت‌وگو ناموفق بود.");
        }
      }
      conversationRef.current = null;
      localStorage.removeItem(`store-ai-conversation:${tenantId}`);
      setMessages([]);
      setValue("");
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "پاک‌کردن گفت‌وگو ناموفق بود.",
      );
    }
  }

  return (
    <div className="fixed bottom-5 left-5 z-50 flex flex-col items-start gap-3">
      {open ? (
        <section
          aria-label="دستیار فروشگاه"
          className="flex h-[min(32rem,75vh)] w-[min(23rem,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-card)] text-[var(--color-text)] shadow-2xl"
        >
          <header className="flex items-center justify-between border-b border-[var(--color-border)]/10 px-4 py-3">
            <div>
              <p className="text-sm font-semibold">دستیار {storeName}</p>
              <p className="text-xs text-[var(--color-muted)]">پاسخ سریع درباره فروشگاه</p>
            </div>
            <div className="flex items-center gap-1">
              <button
                className="rounded-lg px-2 py-1 text-[11px] text-[var(--color-muted)] hover:bg-[var(--color-surface)]/5"
                disabled={pending || !messages.length}
                onClick={() => void resetConversation()}
                type="button"
              >
                گفت‌وگوی جدید
              </button>
              <button
                aria-label="بستن دستیار"
                className="rounded-lg px-2 py-1 text-xl text-[var(--color-muted)] hover:bg-[var(--color-surface)]/5"
                onClick={() => setOpen(false)}
                type="button"
              >
                ×
              </button>
            </div>
          </header>
          <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
            {!messages.length ? (
              <p className="rounded-xl bg-[var(--color-surface)] p-3 leading-6 text-[var(--color-muted)]">
                سلام! درباره تخصص، محصولات، خدمات و موضوعات مرتبط با این کسب‌وکار سؤال بپرسید.
              </p>
            ) : null}
            {messages.map((item) => (
              <p
                className={`max-w-[88%] whitespace-pre-wrap rounded-2xl px-3 py-2 leading-6 ${
                  item.role === "user"
                    ? "mr-auto bg-[var(--color-primary)] text-[var(--color-bg)]"
                    : "ml-auto bg-[color-mix(in_srgb,var(--color-text)_7%,transparent)]"
                }`}
                key={item.id}
              >
                {item.content}
              </p>
            ))}
            {pending ? (
              <p className="ml-auto rounded-2xl bg-[var(--color-surface)] px-3 py-2 text-[var(--color-muted)]">
                در حال نوشتن…
              </p>
            ) : null}
            <div ref={endRef} />
          </div>
          {error ? (
            <div className="flex flex-wrap items-center gap-2 px-4 pb-2" role="alert">
              <p className="text-xs text-red-300">{error}</p>
              {canRetry ? (
                <button
                  className="rounded-lg border border-[var(--color-primary)]/40 px-2 py-1 text-[11px] text-[var(--color-primary)] disabled:opacity-50"
                  disabled={pending}
                  onClick={() => void retryLast()}
                  type="button"
                >
                  ↻ تلاش دوباره
                </button>
              ) : null}
            </div>
          ) : null}
          <div className="flex gap-2 border-t border-[var(--color-border)]/10 p-3">
            <input
              aria-label="پیام شما"
              className="min-w-0 flex-1 rounded-xl border border-[var(--color-border)] bg-[color-mix(in_srgb,var(--color-bg)_70%,transparent)] px-3 py-2 text-sm outline-none focus:border-[var(--color-primary)]/50"
              onChange={(event) => setValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void send();
              }}
              placeholder="سؤال خود را بنویسید…"
              value={value}
            />
            <button
              className="rounded-xl bg-[var(--color-primary)] px-3 py-2 text-sm font-semibold text-[var(--color-bg)] disabled:opacity-50"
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
        className="flex h-14 w-14 items-center justify-center rounded-full border border-[var(--color-accent)]/40 bg-[var(--color-primary)] text-2xl text-[var(--color-bg)] shadow-xl transition hover:scale-105"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        ✦
      </button>
    </div>
  );
}
