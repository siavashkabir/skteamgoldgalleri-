export type BusinessCategoryOption = {
  value: string;
  label: string;
};

const CATEGORIES: BusinessCategoryOption[] = [
  { value: "gold", label: "طلا و جواهر" },
  { value: "mobile", label: "موبایل و لوازم جانبی" },
  { value: "fashion", label: "پوشاک و مد" },
  { value: "food", label: "خوراکی و رستوران" },
  { value: "medical", label: "پزشکی و سلامت" },
  { value: "tourism", label: "گردشگری" },
  { value: "corporate", label: "شرکتی و تجاری" },
  { value: "services", label: "خدمات" },
  { value: "other", label: "سایر" },
];

export function getBusinessCategoryOptions(): BusinessCategoryOption[] {
  return CATEGORIES;
}
