"use client";

import { useState } from "react";
import {
  BUSINESS_GROUP_LABELS,
  type BusinessCategoryOption,
} from "@/lib/business-categories";
import {
  TENANT_MODULES,
  TENANT_MODULE_LABELS,
  type TenantModule,
} from "@/lib/tenant-modules";

const CUSTOM = "__custom__";
const NONE = "";

export default function BusinessModulesFields({
  categories,
  initialType = "",
  initialModules = ["ecommerce", "gallery"],
  inputClass,
}: {
  categories: BusinessCategoryOption[];
  initialType?: string;
  initialModules?: TenantModule[];
  inputClass: string;
}) {
  const savedType = initialType.trim();
  const initialCategory = categories.find(
    (category) => category.id === savedType || category.label === savedType,
  );
  const [choice, setChoice] = useState(
    initialCategory ? initialCategory.id : savedType ? CUSTOM : NONE,
  );
  const [customType, setCustomType] = useState(initialCategory ? "" : savedType);
  const [selected, setSelected] = useState<TenantModule[]>(initialModules);

  const category = categories.find((item) => item.id === choice);
  // Legacy tenants without a type may already use the gold module.
  const keepsGold = !category && initialModules.includes("gold_prices");
  const allowed = category
    ? category.allowedModules
    : TENANT_MODULES.filter((module) => keepsGold || module !== "gold_prices");
  const businessType = category ? category.id : choice === CUSTOM ? customType : "";

  function changeType(next: string) {
    setChoice(next);
    const nextCategory = categories.find((item) => item.id === next);
    if (nextCategory) {
      setSelected(nextCategory.recommendedModules);
    } else {
      setSelected((current) => current.filter((module) => module !== "gold_prices"));
    }
  }

  return (
    <>
      <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
        <label className="text-sm text-[#c5c1b6]">
          نوع کسب‌وکار
          <select
            className={inputClass}
            onChange={(event) => changeType(event.target.value)}
            value={choice}
          >
            <option value={NONE}>انتخاب رسته (اختیاری)</option>
            {Object.entries(BUSINESS_GROUP_LABELS).map(([groupId, groupLabel]) => (
              <optgroup key={groupId} label={groupLabel}>
                {categories
                  .filter((item) => item.group === groupId)
                  .map((item) => (
                    <option key={item.id} value={item.id}>{item.label}</option>
                  ))}
              </optgroup>
            ))}
            <option value={CUSTOM}>سایر</option>
          </select>
        </label>
        {choice === CUSTOM ? (
          <label className="text-sm text-[#c5c1b6]">
            نام رسته دلخواه
            <input
              className={inputClass}
              maxLength={120}
              onChange={(event) => setCustomType(event.target.value)}
              required
              value={customType}
            />
          </label>
        ) : null}
        <input name="business_type" type="hidden" value={businessType} />
      </div>
      <fieldset className="rounded-xl border border-white/[0.08] p-4 sm:col-span-2">
        <legend className="px-2 text-sm font-medium text-[#e5e0d4]">
          ماژول‌های فعال
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {allowed.map((module) => (
            <label className="flex items-center gap-2 text-sm text-[#c5c1b6]" key={module}>
              <input
                checked={selected.includes(module)}
                name="enabled_modules"
                onChange={(event) =>
                  setSelected((current) =>
                    event.target.checked
                      ? [...current, module]
                      : current.filter((item) => item !== module),
                  )
                }
                type="checkbox"
                value={module}
              />
              {TENANT_MODULE_LABELS[module]}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}
