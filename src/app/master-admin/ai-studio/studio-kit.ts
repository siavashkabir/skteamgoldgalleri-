"use client";

import type { AgentConfig, AiStudioSection, ModelOption, StudioSettings } from "@/lib/ai-studio/catalog";

export type Tenant = { id: string; name: string; domain: string | null; slug: string };
export type ChangeSet = {
  id: string;
  kind: string;
  title: string;
  status: "pending" | "approved" | "rejected" | "rolled_back";
  summary: string;
  createdAt: string;
};
export type MediaAsset = { id: string; kind: string; prompt: string; url: string; createdAt: string };
export type StorePersona = {
  displayName: string;
  mode: string;
  allowedTopics: string;
  customPrompt: string;
  duties: string;
};
export type ProviderStatus = {
  provider: string;
  model: string;
  hasKey: boolean;
  enabled: boolean;
  baseUrl: string;
};
export type Overrides = {
  name?: string;
  description?: string;
  heroTitle?: string;
  heroSubtitle?: string;
  logoUrl?: string;
  menu?: { label: string; href: string }[];
  customCss?: string;
  theme?: Record<string, string>;
};

export type StudioState = {
  settings: StudioSettings;
  agents: AgentConfig[];
  changes: ChangeSet[];
  media: MediaAsset[];
  catalog: ModelOption[];
  persona: StorePersona;
  overrides: Overrides;
  providers: ProviderStatus[];
  tenants: Tenant[];
  sections: AiStudioSection[];
  account: string;
};

export type ApiPost = (
  body: Record<string, unknown>,
) => Promise<Record<string, unknown>>;

export type TabProps = {
  busy: string;
  post: ApiPost;
  reload: () => Promise<void>;
  onNotice: (text: string) => void;
  onError: (error: unknown) => void;
};

export const STUDIO_TABS = [
  { id: "overview", label: "نمای کلی" },
  { id: "agents", label: "دستیارها و مدل‌ها" },
  { id: "keys", label: "کلیدهای API" },
  { id: "content", label: "تولید محتوا" },
  { id: "appearance", label: "رنگ، ظاهر و CSS" },
  { id: "menu", label: "منو و چیدمان" },
  { id: "media", label: "عکس، لوگو و ویدئو" },
  { id: "code", label: "کد و ساختار" },
  { id: "changes", label: "تأیید و بازگردانی" },
  { id: "persona", label: "شخصیت فروشگاه" },
  { id: "master", label: "شخصیت پنل مادر" },
  { id: "chat", label: "گفت‌وگو" },
] as const;

export type StudioTabId = (typeof STUDIO_TABS)[number]["id"];

export const INPUT =
  "w-full rounded-xl border border-white/10 bg-[#10100f] px-3 py-2.5 text-sm text-[#f5f2e9] outline-none transition focus:border-[#d6ad56]/50";
export const LABEL = "mb-1.5 block text-[11px] font-medium text-[#8d8a7e]";
export const CARD = "rounded-2xl border border-white/[0.07] bg-[#151514] p-4 sm:p-5";
export const BTN =
  "rounded-xl bg-[#d6ad56] px-4 py-2.5 text-sm font-semibold text-[#211a0d] transition hover:bg-[#e2c16d] disabled:opacity-50";
export const GHOST =
  "rounded-xl border border-white/10 px-3 py-2 text-xs text-[#c9c5b8] transition hover:border-[#d6ad56]/40 hover:text-[#e2c16d] disabled:opacity-50";

export const STATUS_LABEL: Record<ChangeSet["status"], string> = {
  pending: "در انتظار تأیید",
  approved: "اعمال‌شده",
  rejected: "ردشده",
  rolled_back: "بازگردانده‌شده",
};

export const STATUS_STYLE: Record<ChangeSet["status"], string> = {
  pending: "border-amber-400/30 bg-amber-400/10 text-amber-200",
  approved: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
  rejected: "border-white/15 bg-white/5 text-[#9c9a90]",
  rolled_back: "border-sky-400/30 bg-sky-400/10 text-sky-200",
};
