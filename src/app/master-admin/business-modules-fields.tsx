"use client";

import { useState } from "react";
import {
  getAllowedModules,
  type BusinessCategoryOption,
} from "@/lib/business-categories";
import {
  TENANT_MODULE_LABELS,
  type TenantModule,
} from "@/lib/tenant-modules";
import { BUSINESS_TYPES } from "@/lib/tenant-features";

const CUSTOM = "__custom__";
const NONE = "";

export default function BusinessModulesFields({
  categories,
  initialType = "",
  initialModules = ["ecommerce", "gallery"],
  initialTomanRate = "",
  inputClass,
}: {
  categories: BusinessCategoryOption[];
  initialType?: string;
  initialModules?: TenantModule[];
  initialTomanRate?: string;
  inputClass: string;
}) {
  const savedType = initialType.trim();
  const initialDefinition = BUSINESS_TYPES.find(
    (item) => item.code === savedType || item.label === savedType,
  );
  const initialCategory = categories.find(
    (category) =>
      category.id === savedType ||
      category.id === initialDefinition?.code ||
      category.label === savedType ||
      category.label === initialDefinition?.label,
  );
  const [choice, setChoice] = useState(
    initialDefinition
      ? initialDefinition.code
      : initialCategory
        ? initialCategory.id
        : savedType
          ? CUSTOM
          : NONE,
  );
  const [customType, setCustomType] = useState(
    initialCategory || initialDefinition ? "" : savedType,
  );
  const [selected, setSelected] = useState<TenantModule[]>(initialModules);

  const selectedDefinition = BUSINESS_TYPES.find((item) => item.code === choice);
  const category = categories.find(
    (item) =>
      item.id === choice ||
      item.id === selectedDefinition?.code ||
      item.label === selectedDefinition?.label,
  );
  // Legacy tenants without a type may already use the gold module.
  const businessType = category ? category.id : choice === CUSTOM ? customType : "";
  const allowed = getAllowedModules(businessType || null);

  function changeType(next: string) {
    setChoice(next);
    const definition = BUSINESS_TYPES.find((item) => item.code === next);
    const nextCategory = categories.find(
      (item) =>
        item.id === next ||
        item.id === definition?.code ||
        item.label === definition?.label,
    );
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
            {BUSINESS_TYPES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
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
        <input name="enabled_modules_present" type="hidden" value="1" />
      </div>
      <fieldset className="rounded-xl border border-white/[0.08] p-4 sm:col-span-2">
        <legend className="px-2 text-sm font-medium text-[#e5e0d4]">
          ماژول‌های فعال
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {(["reels","articles"] as TenantModule[]).map((module) => (
            <label className="flex items-center gap-2 text-sm text-[#c5c1b6]" key={`featured-${module}`}>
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
              {module === "reels" ? "فعال‌سازی بخش ریلز" : "فعال‌سازی بخش مقالات/آموزش"}
            </label>
          ))}
          {allowed.map((module) => (
            module === "reels" || module === "articles" ? null :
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
      {allowed.includes("gold_prices") || selected.includes("gold_prices") ? (
        <label className="text-sm text-[#c5c1b6] sm:col-span-2">
          نرخ بازار دلار (تومان)
          <input
            className={inputClass}
            defaultValue={initialTomanRate}
            min="1"
            name="toman_rate"
            step="any"
            type="number"
          />
          <span className="mt-1 block text-xs text-[#77766e]">
            فقط برای کسب‌وکارهای دارای ماژول قیمت طلا استفاده می‌شود.
          </span>
        </label>
      ) : null}
    </>
  );
}
