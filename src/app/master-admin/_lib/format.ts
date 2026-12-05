/** تبدیل‌ها و قالب‌بندی‌های مشترک پنل مادر. */

export function parsePhoneNumbers(value: unknown): string[] {
  const parsed: unknown = JSON.parse(typeof value === "string" ? value : "[]");
  if (!Array.isArray(parsed) || !parsed.every((phone) => typeof phone === "string")) {
    throw new Error("شماره‌های تماس ذخیره‌شده معتبر نیستند.");
  }
  return parsed;
}

export function parseKycData(value: unknown): Record<string, string> {
  let parsed: unknown;
  try {
    parsed = typeof value === "string" ? JSON.parse(value) : value;
  } catch {
    throw new Error("اطلاعات احراز هویت ذخیره‌شده معتبر نیست.");
  }
  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed) ||
    !Object.values(parsed).every((item) => typeof item === "string")
  ) {
    throw new Error("اطلاعات احراز هویت ذخیره‌شده معتبر نیست.");
  }
  return parsed as Record<string, string>;
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
  }).format(new Date(`${value.replace(" ", "T")}Z`));
}

export function formatToday() {
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "full" }).format(new Date());
}

export function tenantStatusLabel(status: "active" | "trial" | "suspended") {
  return status === "active" ? "فعال" : status === "trial" ? "آزمایشی" : "تعلیق‌شده";
}
