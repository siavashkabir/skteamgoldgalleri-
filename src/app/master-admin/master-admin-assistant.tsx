"use client";

import { useEffect, useRef, useState } from "react";
import {
  assertStorefrontLayoutPatch,
  DEFAULT_THEME_SETTINGS,
  isThemeColor,
  mergeStorefrontLayout,
  STOREFRONT_LAYOUT_SECTION_LABELS,
  STOREFRONT_NAV_ITEM_LABELS,
  type StorefrontLayout,
  type StorefrontNavItem,
  type ThemeSettings,
} from "@/lib/theme-settings";
import { mergeMasterAiProposals } from "@/lib/master-ai-proposal";
import { prepareImageForAi } from "@/lib/media-tools";
import { STOREFRONT_COPY_FIELDS } from "@/lib/theme-settings";

type TenantOption = { id: string; name: string; domain: string | null; themeSettings?: ThemeSettings };
type Attachment = { path: string; url: string; name: string; contentType: string; size: number };
type ChatMessage = { role: "user" | "assistant"; content: string; attachments?: Attachment[] };
type ChatTopic = { id: string; title: string; tenantId: string; generalChat: boolean; messages: ChatMessage[]; proposal?: Record<string, unknown> | null; updatedAt: number };
type Proposal = {
  tenant?: Record<string, unknown>;
  categories?: Array<Record<string, unknown>>;
  products?: Array<Record<string, unknown>>;
  articles?: Array<Record<string, unknown>>;
};

type ArticlePreviewItem = { title: string; content: string; isPublished: boolean };

type Props = {
  tenants?: TenantOption[];
  tenantId?: string;
  tenantName?: string;
  baseTheme?: ThemeSettings;
  lockedTenant?: boolean;
  compact?: boolean;
};

const endpoint = "/api/master-admin/assistant";
const topicsStorageKey = "master-admin-assistant-topics-v1";
const acceptedMedia = "image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm,video/quicktime,audio/mpeg,audio/mp4,audio/wav,audio/ogg,audio/webm";

function normalizeTenantMention(value: string) {
  return value
    .toLocaleLowerCase("fa-IR")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/https?:\/\//g, "")
    .replace(/^www\./, "")
    .replace(/[ـ\s\u200c\u200f\u200e._-]+/g, "")
    .replace(/[؟?!،,؛;:'"()\[\]{}<>]/g, "");
}

function findMentionedTenant(message: string, options: TenantOption[]) {
  const normalizedMessage = normalizeTenantMention(message);
  const matches = options
    .map((tenant) => ({
      tenant,
      terms: [tenant.name, tenant.domain ?? ""]
        .map(normalizeTenantMention)
        .filter((term) => term.length >= 3 && normalizedMessage.includes(term)),
    }))
    .filter((entry) => entry.terms.length > 0)
    .map((entry) => ({ ...entry, score: Math.max(...entry.terms.map((term) => term.length)) }));
  if (!matches.length) return { tenant: null, ambiguous: false };
  const longest = Math.max(...matches.map((entry) => entry.score));
  const best = matches.filter((entry) => entry.score === longest);
  return best.length === 1
    ? { tenant: best[0].tenant, ambiguous: false }
    : { tenant: null, ambiguous: true };
}

export default function MasterAdminAssistant({
  tenants = [],
  tenantId: fixedTenantId,
  tenantName,
  baseTheme,
  lockedTenant = Boolean(fixedTenantId),
  compact = false,
}: Props) {
  const [selectedTenantId, setSelectedTenantId] = useState(fixedTenantId ?? "");
  const [generalChat, setGeneralChat] = useState(false);
  const topicScope = lockedTenant && fixedTenantId ? `locked:${fixedTenantId}` : "main";
  const [topics, setTopics] = useState<ChatTopic[]>([]);
  const [activeTopicId, setActiveTopicId] = useState("");
  const [topicsReady, setTopicsReady] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [value, setValue] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [pending, setPending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sitePending, setSitePending] = useState(false);
  const [canRetry, setCanRetry] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [undoAvailable, setUndoAvailable] = useState(false);
  const [previewUrl, setPreviewUrl] = useState("");
  const [articlePreview, setArticlePreview] = useState<ArticlePreviewItem[]>([]);
  const [previewPending, setPreviewPending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function applyTopic(topic: ChatTopic) {
    setActiveTopicId(topic.id);
    setMessages(topic.messages);
    setSelectedTenantId(topic.tenantId || "");
    setGeneralChat(Boolean(topic.generalChat));
    // پیش‌نویس اعمال‌نشده هم با موضوع ذخیره می‌شود تا پس از بازخوانی صفحه
    // دستیار همچنان بتواند همان مقاله را ویرایش کند.
    setProposal((topic.proposal ?? null) as Proposal | null);
    setAttachments([]);
    setArticlePreview([]);
    setPreviewUrl("");
  }

  async function persistTopics(next: ChatTopic[]) {
    try {
      await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "topics_save", scope: topicScope, topics: next }),
      });
    } catch {
      console.warn("Master Admin topics could not be saved on the server.");
    }
  }

  useEffect(() => {
    // تاریخچهٔ گفتگو روی سرور ذخیره می‌شود؛ localStorage فقط نسخهٔ پشتیبان است.
    let active = true;
    const timer = window.setTimeout(() => {
      const loadFallback = () => {
        let next: ChatTopic[] = [];
        if (!lockedTenant) {
          try {
            const parsed = JSON.parse(localStorage.getItem(topicsStorageKey) ?? "[]") as ChatTopic[];
            if (Array.isArray(parsed)) {
              next = parsed.filter((topic) => topic && typeof topic.id === "string" && Array.isArray(topic.messages));
            }
          } catch {
            next = [];
          }
        }
        if (!next.length) {
          next = [{ id: crypto.randomUUID(), title: "موضوع جدید", tenantId: fixedTenantId ?? "", generalChat: false, messages: [], updatedAt: Date.now() }];
        }
        setTopics(next);
        const preferred = !lockedTenant
          ? next.find((topic) => topic.id === localStorage.getItem(`${topicsStorageKey}:active`))
          : undefined;
        applyTopic(preferred ?? next[0]);
        setTopicsReady(true);
        void persistTopics(next);
      };
      fetch(`${endpoint}?topics=1&scope=${encodeURIComponent(topicScope)}`)
        .then((response) => (response.ok ? response.json() : null))
        .then((data: { topics?: ChatTopic[] } | null) => {
          if (!active) return;
          const remote = Array.isArray(data?.topics)
            ? data!.topics!.filter((topic) => topic && typeof topic.id === "string" && Array.isArray(topic.messages))
            : [];
          if (!remote.length) {
            loadFallback();
            return;
          }
          setTopics(remote);
          const preferred = !lockedTenant
            ? remote.find((topic) => topic.id === localStorage.getItem(`${topicsStorageKey}:active`))
            : undefined;
          applyTopic(preferred ?? remote[0]);
          setTopicsReady(true);
        })
        .catch(() => {
          if (active) loadFallback();
        });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fixedTenantId, lockedTenant, topicScope]);

  useEffect(() => {
    if (lockedTenant || !topicsReady || !activeTopicId) return;
    const timer = window.setTimeout(() => {
      setTopics((current) => current.map((topic) => topic.id === activeTopicId
        ? { ...topic, tenantId: selectedTenantId, generalChat, proposal: (proposal ?? null) as Record<string, unknown> | null, messages: messages.map((message) => ({ role: message.role, content: message.content })), updatedAt: Date.now(), title: topic.title === "موضوع جدید" ? messages.find((message) => message.role === "user")?.content.slice(0, 42) || topic.title : topic.title }
        : topic));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeTopicId, generalChat, lockedTenant, messages, proposal, selectedTenantId, topicsReady]);

  useEffect(() => {
    if (!topicsReady) return;
    try {
      localStorage.setItem(topicsStorageKey, JSON.stringify(topics));
      localStorage.setItem(`${topicsStorageKey}:active`, activeTopicId);
    } catch {
      console.warn("Master Admin chat topics could not be saved in local storage.");
    }
    const timer = window.setTimeout(() => {
      void persistTopics(topics);
    }, 700);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTopicId, topics, topicsReady]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, pending, proposal]);

  useEffect(() => {
    if (!selectedTenantId) {
      return;
    }
    fetch(`${endpoint}?tenantId=${encodeURIComponent(selectedTenantId)}`)
      .then((response) => response.ok ? response.json() : null)
      .then((data: { undoAvailable?: boolean } | null) => setUndoAvailable(Boolean(data?.undoAvailable)))
      .catch(() => setUndoAvailable(false));
  }, [selectedTenantId]);

  async function send() {
    const text = value.trim();
    if ((!text && !attachments.length) || pending) return;
    let requestTenantId = selectedTenantId;
    if (!requestTenantId && !lockedTenant && !generalChat && text) {
      const match = findMentionedTenant(text, tenants);
      if (match.tenant) {
        requestTenantId = match.tenant.id;
        setSelectedTenantId(requestTenantId);
        setNotice(`فروشگاه «${match.tenant.name}» از روی نام صریح پیام انتخاب شد.`);
      } else {
        setError(match.ambiguous
          ? "نام پیام با بیش از یک فروشگاه هم‌خوانی دارد؛ لطفاً فروشگاه هدف را از فهرست انتخاب کن."
          : "برای بررسی یک فروشگاه، ابتدا آن را از فهرست انتخاب کن؛ برای پرسش‌های کلی، «گفت‌وگوی عمومی مستر» را انتخاب کن.");
        return;
      }
    }
    const next = [...messages, { role: "user" as const, content: text, ...(attachments.length ? { attachments } : {}) }];
    setMessages(next);
    setValue("");
    setAttachments([]);
    setPreviewUrl("");
    await requestReply(next, requestTenantId);
  }

  /** یک درخواست گفتگو را می‌فرستد؛ هم ارسال عادی و هم «تلاش دوباره» از همین استفاده می‌کنند. */
  async function requestReply(next: ChatMessage[], requestTenantId: string) {
    if (pending) return;
    setPending(true);
    setCanRetry(false);
    setError("");
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "chat",
          tenantId: requestTenantId || null,
          topicId: activeTopicId || null,
          scope: topicScope,
          messages: next.slice(-24),
          ...(proposal ? { currentProposal: proposal } : {}),
        }),
      });
      const data = await response.json() as { error?: string; message?: string; proposal?: Proposal | null };
      if (!response.ok || !data.message) throw new Error(data.error || "پاسخ دستیار دریافت نشد.");
      setMessages((current) => [...current, { role: "assistant", content: data.message! }]);
      setProposal((current) => mergeMasterAiProposals(current, data.proposal ?? null));
    } catch (requestError) {
      setCanRetry(true);
      setError(requestError instanceof Error ? requestError.message : "ارسال پیام ناموفق بود.");
    } finally {
      setPending(false);
    }
  }

  async function retryLast() {
    if (pending || !messages.length) return;
    await requestReply(messages, selectedTenantId);
  }

  function startNewTopic() {
    const topic: ChatTopic = { id: crypto.randomUUID(), title: "موضوع جدید", tenantId: "", generalChat: false, messages: [], updatedAt: Date.now() };
    setTopics((current) => [topic, ...current].slice(0, 30));
    setActiveTopicId(topic.id);
    setMessages([]);
    setSelectedTenantId("");
    setGeneralChat(false);
    setAttachments([]);
    setProposal(null);
    setError("");
    setNotice("");
  }

  function openTopic(topic: ChatTopic) {
    setActiveTopicId(topic.id);
    setMessages(topic.messages);
    setSelectedTenantId(topic.tenantId || "");
    setGeneralChat(Boolean(topic.generalChat));
    setAttachments([]);
    setProposal((topic.proposal ?? null) as Proposal | null);
    setError("");
    setNotice("");
  }

  function deleteActiveTopic() {
    const current = topics.find((topic) => topic.id === activeTopicId);
    if (!current || !window.confirm(`موضوع «${current.title}» حذف شود؟ این کار قابل بازگشت نیست.`)) return;
    const remaining = topics.filter((topic) => topic.id !== current.id);
    const next = remaining[0] ?? {
      id: crypto.randomUUID(),
      title: "موضوع جدید",
      tenantId: "",
      generalChat: false,
      messages: [],
      updatedAt: Date.now(),
    };
    setTopics(remaining.length ? remaining : [next]);
    if (current.id === activeTopicId) {
      setActiveTopicId(next.id);
      setMessages(next.messages);
      setSelectedTenantId(next.tenantId || "");
      setGeneralChat(Boolean(next.generalChat));
      setAttachments([]);
      setProposal(null);
      setError("");
      setNotice("");
    }
  }

  async function uploadFiles(files: FileList | null) {
    if (!files?.length || uploading) return;
    setUploading(true);
    setError("");
    try {
      for (const file of Array.from(files)) {
        const form = new FormData();
        form.set("action", "upload_media");
        form.set("tenantId", selectedTenantId || "general");
        let payload = file;
        if (file.type.startsWith("image/")) {
          // تصاویر پیش از ارسال کوچک و فشرده می‌شوند تا مدل سریع‌تر بخواند.
          try {
            const prepared = await prepareImageForAi(file);
            payload = prepared.file;
          } catch {
            payload = file;
          }
        }
        form.set("file", payload);
        const response = await fetch(endpoint, { method: "POST", body: form });
        const data = await response.json() as { error?: string; attachment?: Attachment };
        if (!response.ok || !data.attachment) throw new Error(data.error || "بارگذاری پیوست ناموفق بود.");
        setAttachments((current) => [...current, data.attachment!]);
      }
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "بارگذاری پیوست ناموفق بود.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function captureSite() {
    if (!selectedTenantId || pending || sitePending) return;
    setSitePending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "capture_site", tenantId: selectedTenantId }),
      });
      const data = await response.json() as { error?: string; attachments?: Attachment[] };
      if (!response.ok || !data.attachments?.length) {
        throw new Error(data.error || "گرفتن عکس از سایت انجام نشد.");
      }
      setAttachments((current) => [...current, ...data.attachments!]);
      setNotice(
        "عکس دسکتاپ و موبایل سایت پیوست شد. متن پرسش یا دستور را بنویس و ارسال کن.",
      );
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "گرفتن عکس از سایت انجام نشد.",
      );
    } finally {
      setSitePending(false);
    }
  }

  async function apply() {
    if (!proposal || !selectedTenantId || pending) return;
    if (!window.confirm("این تغییرها روی فروشگاه واقعی ذخیره شوند؟ پیش از ذخیره، پیش‌نمایش را بررسی کن؛ بعداً هم می‌توانی «برگرداندن آخرین تغییر AI» را بزنی.")) return;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "apply", tenantId: selectedTenantId, proposal }),
      });
      const data = await response.json() as { error?: string; summary?: string[] };
      if (!response.ok) throw new Error(data.error || "اعمال تغییرها ناموفق بود.");
      setNotice(`تغییرها اعمال شدند: ${(data.summary ?? []).join("، ")}`);
      setMessages((current) => [...current, { role: "assistant", content: "تغییرهای تأییدشده ذخیره شدند. اگر نتیجه مناسب نبود، می‌توانی آخرین تغییر AI را برگردانی." }]);
      setProposal(null);
      setPreviewUrl("");
      setArticlePreview([]);
      setUndoAvailable(true);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "اعمال تغییرها ناموفق بود.");
    } finally {
      setPending(false);
    }
  }

  async function preview() {
    if (!proposal || !selectedTenantId || pending || previewPending) return;
    setPreviewPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "preview", tenantId: selectedTenantId, proposal }),
      });
      const data = await response.json() as {
        error?: string;
        previewUrl?: string;
        articlePreview?: ArticlePreviewItem[];
      };
      if (!response.ok) throw new Error(data.error || "ساخت پیش‌نمایش ناموفق بود.");
      if (data.articlePreview?.length) {
        setArticlePreview(data.articlePreview);
        setPreviewUrl("");
        setNotice("پیش‌نمایش مقاله آماده شد؛ متن را ببین و اگر اوکی بود «تأیید و اعمال» را بزن.");
        return;
      }
      if (!data.previewUrl) throw new Error(data.error || "ساخت پیش‌نمایش ناموفق بود.");
      setArticlePreview([]);
      setPreviewUrl(data.previewUrl);
      setNotice("پیش‌نمایش واقعی آماده شد؛ در قاب زیر آن را ببین و اگر اوکی بود «تأیید و اعمال» را بزن.");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "ساخت پیش‌نمایش ناموفق بود.");
    } finally {
      setPreviewPending(false);
    }
  }

  async function undo() {
    if (!selectedTenantId || pending) return;
    if (!window.confirm("آخرین مجموعه تغییرهایی که دستیار AI برای این فروشگاه اعمال کرده برگردد؟ تغییرهای دستیِ بعد از آن دست‌نخورده می‌مانند.")) return;
    setPending(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "undo", tenantId: selectedTenantId }),
      });
      const data = await response.json() as { error?: string; summary?: string[] };
      if (!response.ok) throw new Error(data.error || "بازگردانی انجام نشد.");
      setUndoAvailable(false);
      setNotice(`آخرین تغییر AI برگردانده شد: ${(data.summary ?? []).join("، ")}`);
      setMessages((current) => [...current, { role: "assistant", content: "آخرین تغییر AI با موفقیت به وضعیت قبلی برگشت." }]);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "بازگردانی انجام نشد.");
    } finally {
      setPending(false);
    }
  }

  const currentTenant = tenants.find((tenant) => tenant.id === selectedTenantId);
  const activeTopic = topics.find((topic) => topic.id === activeTopicId);
  const title = tenantName ?? currentTenant?.name ?? "همه فروشگاه‌های ثبت‌شده";

  return (
    <section className={`rounded-2xl border border-[#d6ad56]/20 bg-[#171716] ${compact ? "p-4" : "p-5 sm:p-6"}`}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#e9e5db]">دستیار هوشمند مستر ادمین</h3>
          <p className="mt-1 text-xs leading-5 text-[#858378]">
            {lockedTenant ? `گفتگو فقط درباره فروشگاه «${tenantName ?? "انتخاب‌شده"}» است.` : "فروشگاه مشخص را برای بررسی انتخاب کن یا حالت عمومی را برای پرسش‌های سامانه به کار ببر."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!lockedTenant ? <button className="rounded-lg border border-[#d6ad56]/30 px-3 py-2 text-xs text-[#e2c16d] hover:bg-[#d6ad56]/[0.08]" onClick={startNewTopic} type="button">＋ موضوع جدید</button> : null}
          {undoAvailable && selectedTenantId ? (
            <button className="rounded-lg border border-amber-300/30 px-3 py-2 text-xs text-amber-200 hover:bg-amber-300/[0.08] disabled:opacity-50" disabled={pending} onClick={() => void undo()} type="button">
              ↶ برگرداندن آخرین تغییر AI
            </button>
          ) : null}
        </div>
      </div>

      {!lockedTenant ? (
        <>
        <div className="mb-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]" aria-label="موضوع‌های ذخیره‌شده">
          <label className="min-w-0 text-xs text-[#c5c1b6]">
            موضوع‌ها ({topics.length.toLocaleString("fa-IR")})
            <select
              aria-label="انتخاب موضوع گفت‌وگو"
              className="mt-1.5 h-9 w-full rounded-lg border border-white/[0.09] bg-[#10100f] px-2.5 text-xs text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60"
              onChange={(event) => {
                const topic = topics.find((item) => item.id === event.target.value);
                if (topic) openTopic(topic);
              }}
              value={activeTopicId}
            >
              {topics.map((topic) => (
                <option key={topic.id} value={topic.id}>
                  {topic.title}{topic.tenantId ? ` · ${tenants.find((tenant) => tenant.id === topic.tenantId)?.name ?? "فروشگاه"}` : topic.generalChat ? " · عمومی" : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button
              aria-label={`حذف موضوع «${activeTopic?.title ?? "جاری"}»`}
              className="h-9 rounded-lg border border-red-300/20 px-3 text-xs text-red-200 hover:bg-red-300/[0.08] disabled:opacity-40"
              disabled={!activeTopic || pending}
              onClick={deleteActiveTopic}
              type="button"
            >
              حذف موضوع
            </button>
          </div>
        </div>
        <label className="mb-4 block text-xs text-[#c5c1b6]">
          نوع گفتگو / فروشگاه هدف
          <select
            className="mt-2 h-11 w-full rounded-xl border border-white/[0.09] bg-[#10100f] px-3 text-sm text-[#f5f2e9] outline-none focus:border-[#d6ad56]/60"
            onChange={(event) => {
              const nextTarget = event.target.value;
              setSelectedTenantId(nextTarget === "__choose__" ? "" : nextTarget);
              setGeneralChat(nextTarget === "");
              setMessages([]);
              setProposal(null);
              setAttachments([]);
              setNotice("");
            }}
            value={selectedTenantId || (generalChat ? "" : "__choose__")}
          >
            <option disabled value="__choose__">— انتخاب نوع گفتگو —</option>
            <option value="">گفت‌وگوی عمومی مستر (پرسش درباره سامانه و موضوعات کلی)</option>
            {tenants.map((tenant) => (
              <option key={tenant.id} value={tenant.id}>{tenant.name}{tenant.domain ? ` — ${tenant.domain}` : ""}</option>
            ))}
          </select>
        </label>
        </>
      ) : null}

      <div className={`mb-3 overflow-y-auto rounded-xl border border-white/[0.07] bg-[#10100f] p-3 ${compact ? "h-64" : "h-80"}`} aria-live="polite">
        {!messages.length ? (
          <p className="rounded-lg bg-white/[0.035] p-3 text-sm leading-6 text-[#969387]">
            {selectedTenantId
              ? `سلام؛ برای «${title}» چه تغییری لازم است؟ مثلاً متن ویترین، رنگ پوسته، دسته‌بندی یا توضیحات یک محصول.`
              : generalChat
                ? "گفت‌وگوی عمومی مستر فعال است؛ درباره سامانه، پنل، امکانات یا موضوعات کلی سؤال کن. در این حالت داده فروشگاه مشخصی خوانده نمی‌شود و تغییر فروشگاه پیشنهاد یا اعمال نخواهد شد."
                : "برای بررسی فروشگاه، آن را از فهرست انتخاب کن؛ برای پرسش‌های کلی، «گفت‌وگوی عمومی مستر» را برگزین. دستورهای ثابت و شخصیت این دستیار در بخش تنظیمات AI مستر ذخیره می‌شود."}
          </p>
        ) : null}
        <div className="space-y-3">
          {messages.map((message, index) => (
            <div className={`max-w-[92%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm leading-6 ${message.role === "user" ? "mr-auto bg-[#d6ad56]/15 text-[#f3e4bd]" : "ml-auto bg-white/[0.06] text-[#e5e0d4]"}`} key={`${index}-${message.role}`}>
              {message.content}
              {message.attachments?.length ? <div className="mt-2 space-y-2">{message.attachments.map((file) => (
                <div className="rounded-lg bg-black/20 p-2" key={file.path}>
                  {file.contentType.startsWith("image/") ? <a href={file.url} target="_blank" rel="noreferrer"><img alt={file.name} className="max-h-40 max-w-full rounded-md object-contain" src={file.url} /></a>
                    : file.contentType.startsWith("video/") ? <video className="max-h-40 max-w-full rounded-md" controls src={file.url} />
                      : file.contentType.startsWith("audio/") ? <audio className="max-w-full" controls src={file.url} />
                        : null}
                  <p className="mt-1 text-[10px] text-[#aaa79b]">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</p>
                </div>
              ))}</div> : null}
            </div>
          ))}
          {pending ? (
            <p className="ml-auto flex w-fit items-center gap-2 rounded-xl bg-white/[0.05] px-3 py-2 text-xs text-[#aaa79b]">
              <span aria-hidden className="inline-block animate-bounce text-base leading-none">🤔</span>
              <span aria-hidden className="inline-block animate-pulse text-base leading-none">🛠️</span>
              در حال بررسی…
            </p>
          ) : null}
          <div ref={endRef} />
        </div>
      </div>

      {proposal ? (
        <div className="mb-3 rounded-xl border border-[#d6ad56]/25 bg-[#d6ad56]/[0.04] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#e2c16d]">پیش‌نمایش تغییرهای پیشنهادی</p>
            <span className="text-[10px] text-[#969387]">هیچ‌چیز تا تأیید تو ذخیره نمی‌شود.</span>
          </div>
          <ProposalPreview proposal={proposal} baseTheme={baseTheme ?? currentTenant?.themeSettings} />
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="h-10 rounded-lg bg-[#d6ad56] px-4 text-xs font-semibold text-[#211a0d] disabled:opacity-50" disabled={pending || !selectedTenantId} onClick={() => void apply()} type="button">
              {pending ? "در حال اعمال…" : "تأیید و اعمال این تغییرها"}
            </button>
            <button className="h-10 rounded-lg border border-[#d6ad56]/40 px-4 text-xs font-semibold text-[#e2c16d] disabled:opacity-50" disabled={pending || previewPending || !selectedTenantId} onClick={() => void preview()} type="button">
              {previewPending ? "در حال ساخت پیش‌نمایش…" : "پیش‌نمایش واقعی سایت"}
            </button>
          </div>
          {articlePreview.length ? (
            <div className="mt-3 space-y-2 rounded-xl border border-white/[0.08] bg-[#0d0d0c] p-3">
              <p className="text-[10px] text-[#969387]">
                پیش‌نمایش مقاله‌ای که با تأیید تو ذخیره می‌شود
              </p>
              {articlePreview.map((item, index) => (
                <details className="rounded-lg border border-white/[0.07] p-2" key={`${index}-${item.title}`} open={index === 0}>
                  <summary className="cursor-pointer text-[11px] font-medium text-[#d8d3c6]">
                    {item.title}{" "}
                    <span className="text-[9px] text-[#969387]">
                      {item.isPublished ? "· منتشر می‌شود" : "· به‌صورت پیش‌نویس"}
                    </span>
                  </summary>
                  <p className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap text-[11px] leading-5 text-[#aaa79b]">
                    {item.content}
                  </p>
                </details>
              ))}
            </div>
          ) : null}
          {previewUrl ? (
            <div className="mt-3 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0d0d0c]">
              <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2 text-[10px] text-[#969387]">
                <span>پیش‌نمایش موقت (بدون ذخیره)</span>
                <a className="text-[#e2c16d] hover:underline" href={previewUrl} rel="noreferrer" target="_blank">باز کردن در تب جدید</a>
              </div>
              <iframe className="h-[420px] w-full bg-white" src={previewUrl} title="پیش‌نمایش فروشگاه" />
            </div>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <div className="mb-2 flex flex-wrap items-center gap-2" role="alert">
          <p className="text-xs text-red-300">{error}</p>
          {canRetry ? (
            <button
              className="rounded-lg border border-[#d6ad56]/40 px-3 py-1.5 text-[11px] text-[#e2c16d] hover:bg-[#d6ad56]/10 disabled:opacity-50"
              disabled={pending}
              onClick={() => void retryLast()}
              type="button"
            >
              ↻ تلاش دوباره
            </button>
          ) : null}
        </div>
      ) : null}
      {notice ? <p className="mb-2 text-xs text-emerald-300" role="status">{notice}</p> : null}
      {attachments.length ? <div className="mb-2 flex flex-wrap gap-2">{attachments.map((file) => (
        <span className="flex items-center gap-2 rounded-lg border border-white/10 px-2 py-1 text-[10px] text-[#c5c1b6]" key={file.path}>
          {file.name} <button aria-label={`حذف ${file.name}`} className="text-red-300" onClick={() => setAttachments((current) => current.filter((item) => item.path !== file.path))} type="button">×</button>
        </span>
      ))}</div> : null}
      {/* در موبایل کادر نوشتن تمام‌عرض و بالای دکمه‌ها می‌نشیند تا متن دیده شود؛
          در نمایشگر بزرگ همه در یک ردیف می‌مانند. */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <input accept={acceptedMedia} className="hidden" multiple onChange={(event) => void uploadFiles(event.target.files)} ref={fileInputRef} type="file" />
        <textarea
          aria-label="پیام برای دستیار مستر"
          className="min-h-28 w-full min-w-0 flex-1 resize-y rounded-xl border border-white/[0.09] bg-[#10100f] px-3 py-3 text-sm leading-6 text-[#f5f2e9] outline-none placeholder:text-[#77766e] focus:border-[#d6ad56]/60 sm:min-h-24"
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send();
            }
          }}
          placeholder={selectedTenantId ? "دستور تغییر را بنویس… (Enter برای ارسال)" : generalChat ? "پرسش عمومی‌ات را بنویس… (Enter برای ارسال)" : "نوع گفتگو را انتخاب کن…"}
          rows={3}
          value={value}
        />
        <div className="grid shrink-0 grid-cols-3 gap-2 sm:flex sm:items-center">
          <button aria-label="افزودن تصویر، ویدیو یا صوت" className="h-11 rounded-xl border border-white/[0.09] px-3 text-sm whitespace-nowrap text-[#e2c16d] disabled:opacity-40" disabled={pending || uploading} onClick={() => fileInputRef.current?.click()} type="button">{uploading ? "…" : "پیوست"}</button>
          <button aria-label="گرفتن عکس زنده از صفحهٔ سایت" className="h-11 rounded-xl border border-[#d6ad56]/40 px-3 text-sm whitespace-nowrap text-[#e2c16d] disabled:opacity-40" disabled={pending || sitePending || !selectedTenantId} onClick={() => void captureSite()} title={selectedTenantId ? "عکس دسکتاپ و موبایل سایت" : "اول فروشگاه هدف را انتخاب کن"} type="button">{sitePending ? "…" : "📷 دیدن سایت"}</button>
          <button className="h-11 rounded-xl bg-[#d6ad56] px-4 text-sm font-semibold text-[#211a0d] disabled:opacity-50" disabled={pending || uploading || (!value.trim() && !attachments.length)} onClick={() => void send()} type="button">
            ارسال
          </button>
        </div>
      </div>
      {uploading ? <p className="mt-2 text-[10px] text-[#e2c16d]">در حال فشرده‌سازی و بارگذاری پیوست؛ تا پایان آن می‌توانی متن پیام را بنویسی.</p> : null}
      <p className="mt-2 text-[10px] leading-5 text-[#77766e]">
        تصاویر پیش از ارسال به مدل فشرده می‌شوند تا سرعت پاسخ بیشتر و موضوع دقیق‌تر خوانده شود. ویدیو و صوت امن پیوست و پخش می‌شوند؛ تحلیل محتوای آن‌ها فقط بر پایهٔ توضیح تو انجام می‌شود. با «📷 دیدن سایت» عکس زندهٔ دسکتاپ و موبایل فروشگاه انتخاب‌شده پیوست می‌شود. برای ویرایش تصویر و ویدیو و تولید متن آماده، از استودیوی هوش مصنوعی پنل فروشگاه استفاده کن.
      </p>
    </section>
  );
}

type PreviewPalette = Record<
  "primary" | "background" | "text" | "accent" | "card" | "surface" | "muted" | "border",
  string
>;

function LayoutLivePreview({
  layout,
  palette,
  storeName,
}: {
  layout: StorefrontLayout;
  palette: PreviewPalette;
  storeName: string;
}) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const visibleItems = layout.nav.items.filter((item) => item.visible);
  const hiddenItems = layout.nav.items.filter((item) => !item.visible);
  const label = (item: StorefrontNavItem) =>
    item.label ?? STOREFRONT_NAV_ITEM_LABELS[item.id];
  const hamburgerActive =
    layout.nav.mobileMenu === "always" ||
    (layout.nav.mobileMenu === "auto" &&
      visibleItems.some((item) => item.id !== "cart" && item.id !== "wishlist"));
  const hamburgerLabel = layout.nav.mobileMenu === "always"
    ? "همیشه فعال"
    : layout.nav.mobileMenu === "never"
      ? "خاموش"
      : "خودکار";
  const headerHeight = layout.headerDensity === "compact" ? 42 : 54;
  const justify =
    layout.menuAlign === "start"
      ? "justify-start gap-4"
      : layout.menuAlign === "center"
        ? "justify-center gap-4"
        : "justify-between";
  const menuColumns =
    layout.mobileMenuStyle === "list" || layout.mobileMenuColumns === 1
      ? "grid-cols-1"
      : "grid-cols-2";

  const desktopMenu = (
    <div className={`flex flex-wrap items-center ${justify} gap-2`}>
      {visibleItems.length ? (
        visibleItems.map((item) => (
          <span
            className="whitespace-nowrap rounded-md px-1.5 py-1 text-[9px]"
            key={item.id}
            style={{ color: palette.muted }}
          >
            {item.id === "wishlist" ? "♡" : item.id === "cart" ? `${label(item)} · ۰` : label(item)}
          </span>
        ))
      ) : (
        <span className="text-[9px]" style={{ color: palette.muted }}>
          هیچ آیتمی برای نمایش در منوی اصلی نیست.
        </span>
      )}
      {hamburgerActive ? (
        <span
          aria-label="دکمهٔ منوی همبرگری"
          className="flex h-6 w-6 items-center justify-center rounded-md border text-[10px]"
          style={{ borderColor: palette.border, color: palette.text }}
        >
          ☰
        </span>
      ) : null}
      <span
        className="rounded-md px-2 py-1 text-[9px] font-semibold"
        style={{ backgroundColor: palette.primary, color: palette.background }}
      >
        ورود / حساب
      </span>
    </div>
  );

  const mobileMenu = (
    <div
      className={`grid ${menuColumns} gap-1.5 rounded-b-lg border-t p-2`}
      style={{ backgroundColor: palette.background, borderColor: palette.border }}
    >
      {visibleItems.map((item) => (
        <span
          className="rounded-md px-2 py-1.5 text-[9px]"
          key={item.id}
          style={{
            backgroundColor: palette.surface,
            color: palette.muted,
            gridColumn: item.id === "categories" ? "1 / -1" : undefined,
          }}
        >
          {item.id === "wishlist" ? `♡ ${label(item)}` : item.id === "cart" ? `${label(item)} · ۰` : label(item)}
        </span>
      ))}
      <span
        className="rounded-md px-2 py-1.5 text-center text-[9px] font-semibold"
        style={{ backgroundColor: palette.primary, color: palette.background, gridColumn: "1 / -1" }}
      >
        ورود / حساب
      </span>
    </div>
  );

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#0d0d0c] p-2">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1" role="group" aria-label="نمای پیش‌نمایش">
          {(["desktop", "mobile"] as const).map((mode) => (
            <button
              className={`rounded-md px-2 py-1 text-[10px] ${device === mode ? "bg-[#d6ad56] font-semibold text-[#211a0d]" : "border border-white/10 text-[#c5c1b6]"}`}
              key={mode}
              onClick={() => setDevice(mode)}
              type="button"
            >
              {mode === "desktop" ? "دسکتاپ" : "موبایل"}
            </button>
          ))}
        </div>
        <span className="text-[10px] text-[#969387]">
          منوی همبرگری: {hamburgerLabel} · {layout.mobileMenuStyle === "list" || layout.mobileMenuColumns === 1 ? "یک‌ستونه" : "دو‌ستونه"} · هدر {layout.headerDensity === "compact" ? "فشرده" : "معمولی"}
        </span>
      </div>

      <div
        className={`overflow-hidden rounded-lg border ${device === "desktop" ? "w-full" : "mx-auto w-[220px]"}`}
        style={{ backgroundColor: palette.background, borderColor: palette.border }}
      >
        <div
          className={`flex items-center ${justify} gap-2 px-2`}
          style={{ height: headerHeight, backgroundColor: palette.background }}
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[9px] font-bold"
              style={{ backgroundColor: palette.surface, color: palette.primary }}
            >
              {storeName.trim().slice(0, 1) || "ت"}
            </span>
            <span className="truncate text-[10px] font-semibold" style={{ color: palette.text }}>
              {storeName || "نام فروشگاه"}
            </span>
          </span>
          {device === "desktop" ? desktopMenu : (
            hamburgerActive ? (
              <span
                className="flex h-6 w-6 items-center justify-center rounded-md border text-[10px]"
                style={{ borderColor: palette.border, color: palette.text }}
              >
                ☰
              </span>
            ) : (
              <span className="text-[9px]" style={{ color: palette.muted }}>
                بدون منوی همبرگری
              </span>
            )
          )}
        </div>
        {device === "mobile" && hamburgerActive ? mobileMenu : null}
        <div className="px-2 py-2" style={{ backgroundColor: palette.card }}>
          <p
            className={`text-[9px] leading-4 ${layout.heroAlign === "center" ? "text-center" : layout.heroAlign === "end" ? "text-left" : "text-right"}`}
            style={{ color: palette.text, fontSize: layout.heroSize === "lg" ? 11 : layout.heroSize === "sm" ? 8 : 9 }}
          >
            پیش‌نمایش عنوان و متن هیرو
          </p>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-1">
        {layout.sectionOrder.map((section, index) => (
          <span
            className={`rounded-md border px-1.5 py-0.5 text-[9px] ${layout.hiddenSections.includes(section) ? "border-red-300/25 text-red-200/70 line-through" : "border-white/10 text-[#c5c1b6]"}`}
            key={section}
          >
            {(index + 1).toLocaleString("fa-IR")}. {STOREFRONT_LAYOUT_SECTION_LABELS[section]}
          </span>
        ))}
      </div>
      {hiddenItems.length ? (
        <p className="mt-1 text-[9px] text-[#969387]">
          مخفی در منو: {hiddenItems.map((item) => label(item)).join("، ")}
        </p>
      ) : null}
    </div>
  );
}

function ProposalPreview({ proposal, baseTheme }: { proposal: Proposal; baseTheme?: ThemeSettings }) {
  const labels: Record<string, string> = {
    name: "نام فروشگاه",
    description: "توضیحات فروشگاه",
    heroTitle: "عنوان ویترین",
    heroSubtitle: "زیرعنوان ویترین",
    businessType: "نوع کسب‌وکار",
    templateId: "قالب",
    theme: "رنگ و پوسته",
    layout: "چیدمان صفحه",
    headerDensity: "تراکم هدر",
    headerSticky: "هدر چسبان",
    menuAlign: "تراز منو",
    mobileMenuStyle: "سبک منوی موبایل",
    mobileMenuColumns: "ستون‌های منوی موبایل",
    heroAlign: "تراز متن هیرو",
    heroSize: "اندازهٔ متن هیرو",
    sectionOrder: "ترتیب بخش‌ها",
    hiddenSections: "بخش‌های پنهان",
    nav: "منوهای سایت",
    mobileMenu: "منوی همبرگری",
    items: "آیتم‌های منو",
    order: "ترتیب منو",
    primary: "رنگ اصلی",
    background: "پس‌زمینه",
    text: "متن",
    accent: "رنگ تأکیدی",
    card: "کارت",
    surface: "سطح",
    muted: "متن کم‌رنگ",
    border: "حاشیه",
    categories: "دسته‌بندی‌ها",
    products: "محصولات",
    articles: "مقالات سایت",
  };
  const [copied, setCopied] = useState(false);
  const count = Object.keys(proposal.tenant ?? {}).length + (proposal.categories?.length ?? 0) + (proposal.products?.length ?? 0) + (proposal.articles?.length ?? 0);
  const rawTheme = proposal.tenant?.theme;
  const themePatch = rawTheme && typeof rawTheme === "object" && !Array.isArray(rawTheme)
    ? rawTheme as Record<string, unknown>
    : {};
  const color = (key: keyof Pick<ThemeSettings, "primary" | "background" | "text" | "accent" | "card" | "surface" | "muted" | "border">) => {
    const proposed = themePatch[key];
    if (typeof proposed === "string" && isThemeColor(proposed)) return proposed;
    const existing = baseTheme?.[key] ?? DEFAULT_THEME_SETTINGS[key];
    return isThemeColor(existing) ? existing : DEFAULT_THEME_SETTINGS[key];
  };
  const palette = {
    primary: color("primary"), background: color("background"), text: color("text"),
    accent: color("accent"), card: color("card"), surface: color("surface"),
    muted: color("muted"), border: color("border"),
  };
  const themeChange = Object.keys(themePatch).length > 0;
  const rawLayout = themePatch.layout;
  const layoutPatch =
    rawLayout && typeof rawLayout === "object" && !Array.isArray(rawLayout)
      ? (rawLayout as Record<string, unknown>)
      : {};
  const layoutEntries = Object.entries(layoutPatch).map(
    ([key, value]) => `${labels[key] ?? key}: ${formatValue(value)}`,
  );
  const baseLayout = baseTheme?.layout ?? DEFAULT_THEME_SETTINGS.layout;
  let previewLayout = baseLayout;
  let layoutError = "";
  if (layoutEntries.length) {
    try {
      previewLayout = mergeStorefrontLayout(
        baseLayout,
        assertStorefrontLayoutPatch(layoutPatch),
      );
    } catch (previewError) {
      layoutError = previewError instanceof Error
        ? previewError.message
        : "پیش‌نویس چیدمان معتبر نیست.";
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-white/[0.08] bg-[#111110] p-3 text-xs text-[#c5c1b6]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="font-medium text-[#e2c16d]">
          {themeChange
            ? layoutEntries.length
              ? "پیش‌نمایش رنگ و چیدمان پیشنهادی"
              : "پیش‌نمایش دیداری رنگ‌های پیشنهادی"
            : "خلاصهٔ تغییرهای پیشنهادی"}
        </p>
        <button className="shrink-0 rounded-md border border-white/10 px-2 py-1.5 text-[10px] text-[#c5c1b6] hover:bg-white/[0.05]" onClick={() => {
          void navigator.clipboard.writeText(JSON.stringify(proposal, null, 2)).then(() => setCopied(true)).catch(() => setCopied(false));
        }} type="button">{copied ? "کپی شد" : "کپی جزئیات"}</button>
      </div>

      <div className="max-h-[min(58vh,480px)] space-y-3 overflow-y-auto overscroll-contain pr-1">
        {proposal.articles?.length ? (
          <div className="space-y-2 rounded-lg bg-black/20 p-3">
            <p className="text-[10px] font-semibold text-[#e2c16d]">
              {proposal.articles.length.toLocaleString("fa-IR")} مقالهٔ پیشنهادی
            </p>
            {proposal.articles.map((raw, index) => {
              const title = typeof raw.title === "string" ? raw.title : `مقالهٔ ${index + 1}`;
              const content = typeof raw.content === "string" ? raw.content : "";
              const publish = raw.isPublished === true;
              return (
                <details className="rounded-lg border border-white/[0.08] bg-[#10100f] p-2" key={`${index}-${title}`} open={index === 0}>
                  <summary className="cursor-pointer text-[11px] font-medium text-[#d8d3c6]">
                    {title}{" "}
                    <span className="text-[9px] text-[#969387]">
                      {publish ? "· منتشر می‌شود" : "· پیش‌نویس (منتشر نمی‌شود)"}
                    </span>
                  </summary>
                  <p className="mt-2 max-h-48 overflow-y-auto whitespace-pre-wrap text-[11px] leading-5 text-[#aaa79b]">
                    {content || "متن مقاله خالی است."}
                  </p>
                </details>
              );
            })}
          </div>
        ) : null}
        {themeChange ? (
          <div className="overflow-hidden rounded-xl border shadow-sm" style={{ backgroundColor: palette.background, borderColor: palette.border, color: palette.text }}>
            <div className="flex items-center justify-between border-b px-3 py-2" style={{ backgroundColor: palette.surface, borderColor: palette.border }}>
              <span className="font-semibold" style={{ color: palette.primary }}>{proposal.tenant?.name && typeof proposal.tenant.name === "string" ? proposal.tenant.name : "نام فروشگاه"}</span>
              <div className="flex gap-3 text-[9px]" style={{ color: palette.muted }}><span>خانه</span><span>خدمات</span><span>تماس</span></div>
            </div>
            <div className="space-y-3 p-3">
              <div className="rounded-lg border p-3" style={{ backgroundColor: palette.card, borderColor: palette.border }}>
                <p className="mb-1 text-[9px]" style={{ color: palette.accent }}>پیش‌نمایش ویترین</p>
                <p className="text-sm font-bold">رنگ تازه، تجربه‌ای آرام‌تر</p>
                <p className="mt-1 text-[10px] leading-5" style={{ color: palette.muted }}>این ماکت نمونه، ترکیب رنگ پس‌زمینه، کارت‌ها و دکمه‌ها را نشان می‌دهد.</p>
                <button className="mt-2 rounded-md px-3 py-1.5 text-[9px] font-semibold" style={{ backgroundColor: palette.primary, color: palette.background }}>مشاهده خدمات</button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {["خدمات تخصصی", "رزرو مشاوره"].map((item) => <div className="rounded-lg border p-2 text-[9px]" key={item} style={{ backgroundColor: palette.surface, borderColor: palette.border }}>{item}<span className="mt-1 block" style={{ color: palette.muted }}>نمونهٔ کارت سایت</span></div>)}
              </div>
            </div>
          </div>
        ) : null}

        {layoutEntries.length ? (
          <div className="rounded-lg bg-black/20 px-2 py-2">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-[10px] font-semibold text-[#e2c16d]">
                پیش‌نمایش زندهٔ منو و چیدمان
              </span>
              <span className="text-[10px] text-[#969387]">
                {layoutError
                  ? `این پیش‌نویس هنوز معتبر نیست: ${layoutError}`
                  : "با هر اصلاح، همین پیش‌نمایش به‌روز می‌شود؛ تا تأیید نهایی ذخیره نمی‌شود."}
              </span>
            </div>
            <LayoutLivePreview
              layout={previewLayout}
              palette={palette}
              storeName={
                typeof proposal.tenant?.name === "string" && proposal.tenant.name.trim()
                  ? proposal.tenant.name
                  : baseTheme
                    ? "فروشگاه"
                    : "نام فروشگاه"
              }
            />
          </div>
        ) : null}
        {layoutEntries.length ? (
          <div className="rounded-lg bg-black/20 px-3 py-2 leading-5">
            <span className="font-semibold text-[#e2c16d]">چیدمان صفحه:</span>
            <ul className="mt-1 list-disc space-y-0.5 pr-4">
              {layoutEntries.map((entry) => (
                <li key={entry}>{entry}</li>
              ))}
            </ul>
          </div>
        ) : null}
        {(() => {
          const rawCopy = themePatch.copy;
          if (!rawCopy || typeof rawCopy !== "object" || Array.isArray(rawCopy)) return null;
          const entries = Object.entries(rawCopy as Record<string, unknown>).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string",
          );
          if (!entries.length) return null;
          return (
            <div className="rounded-lg bg-black/20 px-3 py-2 leading-5">
              <span className="font-semibold text-[#e2c16d]">
                متن‌های سایت ({entries.length.toLocaleString("fa-IR")}):
              </span>
              <ul className="mt-1 list-disc space-y-1 pr-4">
                {entries.map(([key, text]) => (
                  <li className="break-words" key={key}>
                    <span className="text-[#969387]">
                      {STOREFRONT_COPY_FIELDS.find((field) => field.key === key)?.label ?? key}:
                    </span>{" "}
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          );
        })()}
        {Object.entries(proposal.tenant ?? {}).filter(([key]) => key !== "theme").map(([key, value]) => (
          <div className="max-h-24 overflow-y-auto break-words rounded-lg bg-black/20 px-3 py-2 leading-5" key={key}>
            <span className="font-semibold text-[#e2c16d]">{labels[key] ?? key}:</span> {formatValue(value)}
          </div>
        ))}
        {proposal.categories?.length ? <p className="rounded-lg bg-black/20 px-3 py-2">{proposal.categories.length.toLocaleString("fa-IR")} تغییر در دسته‌بندی‌ها</p> : null}
        {proposal.products?.length ? <p className="rounded-lg bg-black/20 px-3 py-2">{proposal.products.length.toLocaleString("fa-IR")} تغییر در محصولات</p> : null}
        {!count ? <p>پیشنهادی برای نمایش وجود ندارد.</p> : null}
        {themeChange ? <div className="flex flex-wrap gap-2" aria-label="رنگ‌های پیشنهادی">
          {(["primary", "background", "text", "accent", "card", "surface"] as const).map((key) => (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2 py-1 text-[9px]" key={key}>
              <span className="h-3 w-3 rounded-full border border-white/20" style={{ backgroundColor: palette[key] }} />{labels[key]}: {palette[key]}
            </span>
          ))}
        </div> : null}
        <p className="text-[10px] leading-5 text-[#969387]">این پیش‌نمایش ماکت دیداری است؛ شکل نهایی بسته به قالب و اجزای واقعی فروشگاه کمی تفاوت دارد.</p>
      </div>
    </div>
  );
}

function formatValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}
