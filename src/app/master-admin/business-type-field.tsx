"use client";

import { useState } from "react";

const otherValue = "__other__";
const suggestedTypes = [
  "طلا و جواهر",
  "پزشکی و سلامت",
  "صنعت",
  "خودرو و قطعات",
  "گردشگری",
  "شرکتی",
];

export default function BusinessTypeField({
  businessTypes,
  initialValue = "",
  inputClass,
}: {
  businessTypes: string[];
  initialValue?: string;
  inputClass: string;
}) {
  const savedType = initialValue.trim();
  const options = [...new Set([...suggestedTypes, ...businessTypes, savedType]
    .map((type) => type.trim())
    .filter(Boolean))];
  const [choice, setChoice] = useState(savedType);
  const [isOther, setIsOther] = useState(false);
  const [customType, setCustomType] = useState("");

  return (
    <div className="text-sm text-[#c5c1b6]">
      <label>
        نوع کسب‌وکار
        <select
          className={inputClass}
          onChange={(event) => {
            setIsOther(event.target.value === otherValue);
            if (event.target.value !== otherValue) setChoice(event.target.value.slice(5));
          }}
          value={isOther ? otherValue : choice ? `type:${choice}` : ""}
        >
          <option value="">انتخاب رسته (اختیاری)</option>
          {options.map((type) => <option key={type} value={`type:${type}`}>{type}</option>)}
          <option value={otherValue}>سایر</option>
        </select>
      </label>
      {!isOther ? <input name="business_type" type="hidden" value={choice} /> : null}
      {isOther ? (
        <label className="mt-2 block">
          نام رسته دلخواه
          <input
            className={inputClass}
            maxLength={120}
            name="business_type"
            onChange={(event) => setCustomType(event.target.value)}
            required
            value={customType}
          />
        </label>
      ) : null}
    </div>
  );
}
