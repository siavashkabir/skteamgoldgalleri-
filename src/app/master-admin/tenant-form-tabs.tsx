"use client";

import { useState, type ReactNode } from "react";

export type TenantFormTabId = "basic" | "branding" | "modules" | "ai" | "identity";

const tabs: { id: TenantFormTabId; label: string }[] = [
  { id: "basic", label: "اطلاعات پایه" },
  { id: "branding", label: "برندینگ" },
  { id: "modules", label: "ماژول‌ها" },
  { id: "ai", label: "هوش مصنوعی" },
  { id: "identity", label: "هویت و ارتباط" },
];

export default function TenantFormTabs({
  children,
  enabledTabs,
}: {
  children: Record<TenantFormTabId, ReactNode>;
  enabledTabs?: TenantFormTabId[];
}) {
  const [activeTab, setActiveTab] = useState<TenantFormTabId>("basic");
  const visibleTabs = tabs.filter(
    (tab) => !enabledTabs || enabledTabs.includes(tab.id),
  );
  const selectedTab = visibleTabs.some((tab) => tab.id === activeTab)
    ? activeTab
    : visibleTabs[0]?.id ?? "basic";

  return (
    <div>
      <div
        aria-label="بخش‌های تنظیمات فروشگاه"
        className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-white/[0.08] bg-black/20 p-1.5 sm:grid-cols-5"
        role="tablist"
      >
        {visibleTabs.map((tab) => (
          <button
            aria-selected={selectedTab === tab.id}
            className={`rounded-lg px-3 py-2.5 text-xs font-medium transition ${
              selectedTab === tab.id
                ? "bg-[#d6ad56] text-[#211a0d]"
                : "text-[#aaa79b] hover:bg-white/[0.06] hover:text-white"
            }`}
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            role="tab"
            type="button"
          >
            {tab.label}
          </button>
        ))}
      </div>
      {visibleTabs.map((tab) => (
        <div
          aria-hidden={selectedTab !== tab.id}
          hidden={selectedTab !== tab.id}
          key={tab.id}
          role="tabpanel"
        >
          {children[tab.id]}
        </div>
      ))}
    </div>
  );
}
