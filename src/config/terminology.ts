export type TerminologyKind =
  | "ecommerce"
  | "clinic"
  | "real_estate"
  | "restaurant";

export type Terminology = {
  product: string;
  products: string;
  price: string;
  cart: string;
  addProduct: string;
  editProduct: string;
  addToCart: string;
  addedToCart: string;
  removeProduct: string;
  viewProducts: string;
  allProducts: string;
  featuredProducts: string;
  productName: string;
  productImages: string;
  productDescription: string;
  productSpecs: string;
  showProduct: string;
  productCount: string;
  emptyProducts: string;
  emptyCategory: string;
  priceOnRequest: string;
  priceUnavailable: string;
  cartEmpty: string;
  goToCart: string;
  backToCart: string;
  backToCatalog: string;
  yourCart: string;
  itemsInCart: string;
  deletedProduct: string;
  manageProductsHint: string;
  categoryAttachHint: string;
  productsRegistered: string;
  noWishlistItems: string;
  reviewOnlyBuyers: string;
};

const ecommerce: Terminology = {
  product: "محصول",
  products: "محصولات",
  price: "قیمت",
  cart: "سبد خرید",
  addProduct: "افزودن محصول",
  editProduct: "ویرایش محصول",
  addToCart: "افزودن به سبد خرید",
  addedToCart: "به سبد اضافه شد ✓",
  removeProduct: "حذف محصول",
  viewProducts: "دیدن محصولات",
  allProducts: "همه محصولات",
  featuredProducts: "محصولات منتخب",
  productName: "نام محصول",
  productImages: "تصاویر محصول",
  productDescription: "توضیحات محصول",
  productSpecs: "مشخصات محصول",
  showProduct: "نمایش محصول در فروشگاه",
  productCount: "محصول",
  emptyProducts: "هنوز محصولی ثبت نشده است.",
  emptyCategory: "در این دسته‌بندی محصولی ثبت نشده است.",
  priceOnRequest: "قیمت استعلام شود",
  priceUnavailable: "قیمت در دسترس نیست",
  cartEmpty: "سبد خرید شما خالی است",
  goToCart: "رفتن به سبد خرید",
  backToCart: "بازگشت به سبد خرید",
  backToCatalog: "مشاهده محصولات",
  yourCart: "سبد خرید شما",
  itemsInCart: "عدد محصول در سبد خرید",
  deletedProduct: "محصول حذف‌شده",
  manageProductsHint: "مشخصات، تصویر، قیمت و وضعیت نمایش محصولات را مدیریت کنید.",
  categoryAttachHint: "دسته‌بندی‌های تو‌در‌تو بسازید و آن‌ها را به محصولات متصل کنید.",
  productsRegistered: "محصولات ثبت‌شده در فروشگاه",
  noWishlistItems: "هنوز محصولی به علاقه‌مندی‌ها اضافه نکرده‌اید.",
  reviewOnlyBuyers: "فقط خریداران این محصول امکان ثبت دیدگاه دارند.",
};

const clinic: Terminology = {
  product: "خدمت",
  products: "خدمات",
  price: "تعرفه",
  cart: "رزرو نوبت",
  addProduct: "افزودن خدمت",
  editProduct: "ویرایش خدمت",
  addToCart: "افزودن به رزرو نوبت",
  addedToCart: "به رزرو نوبت اضافه شد ✓",
  removeProduct: "حذف خدمت",
  viewProducts: "دیدن خدمات",
  allProducts: "همه خدمات",
  featuredProducts: "خدمات و جلسات منتخب",
  productName: "عنوان خدمت / جلسه",
  productImages: "تصاویر خدمت",
  productDescription: "توضیحات خدمت",
  productSpecs: "مشخصات جلسه",
  showProduct: "نمایش خدمت در وب‌سایت",
  productCount: "خدمت",
  emptyProducts: "هنوز خدمتی ثبت نشده است.",
  emptyCategory: "در این دسته‌بندی خدمتی ثبت نشده است.",
  priceOnRequest: "تعرفه استعلام شود",
  priceUnavailable: "تعرفه در دسترس نیست",
  cartEmpty: "فهرست رزرو نوبت شما خالی است",
  goToCart: "رفتن به رزرو نوبت",
  backToCart: "بازگشت به رزرو نوبت",
  backToCatalog: "مشاهده خدمات",
  yourCart: "رزرو نوبت شما",
  itemsInCart: "خدمت در فهرست رزرو",
  deletedProduct: "خدمت حذف‌شده",
  manageProductsHint: "مشخصات، تصویر، تعرفه و وضعیت نمایش خدمات و جلسات را مدیریت کنید.",
  categoryAttachHint: "دسته‌بندی‌های تو‌در‌تو بسازید و آن‌ها را به خدمات متصل کنید.",
  productsRegistered: "خدمات ثبت‌شده",
  noWishlistItems: "هنوز خدمتی به علاقه‌مندی‌ها اضافه نکرده‌اید.",
  reviewOnlyBuyers: "فقط دریافت‌کنندگان این خدمت امکان ثبت دیدگاه دارند.",
};

const realEstate: Terminology = {
  product: "ملک",
  products: "املاک",
  price: "قیمت / ودیعه",
  cart: "درخواست مشاوره",
  addProduct: "افزودن ملک",
  editProduct: "ویرایش ملک",
  addToCart: "افزودن به درخواست مشاوره",
  addedToCart: "به درخواست مشاوره اضافه شد ✓",
  removeProduct: "حذف ملک",
  viewProducts: "دیدن املاک",
  allProducts: "همه املاک",
  featuredProducts: "املاک منتخب",
  productName: "عنوان ملک",
  productImages: "تصاویر ملک",
  productDescription: "توضیحات ملک",
  productSpecs: "مشخصات ملک",
  showProduct: "نمایش ملک در وب‌سایت",
  productCount: "ملک",
  emptyProducts: "هنوز ملکی ثبت نشده است.",
  emptyCategory: "در این دسته‌بندی ملکی ثبت نشده است.",
  priceOnRequest: "قیمت / ودیعه استعلام شود",
  priceUnavailable: "قیمت در دسترس نیست",
  cartEmpty: "فهرست درخواست مشاوره شما خالی است",
  goToCart: "رفتن به درخواست مشاوره",
  backToCart: "بازگشت به درخواست مشاوره",
  backToCatalog: "مشاهده املاک",
  yourCart: "درخواست مشاوره شما",
  itemsInCart: "ملک در فهرست مشاوره",
  deletedProduct: "ملک حذف‌شده",
  manageProductsHint: "مشخصات، تصویر، قیمت / ودیعه و وضعیت نمایش املاک را مدیریت کنید.",
  categoryAttachHint: "دسته‌بندی‌های تو‌در‌تو بسازید و آن‌ها را به املاک متصل کنید.",
  productsRegistered: "املاک ثبت‌شده",
  noWishlistItems: "هنوز ملکی به علاقه‌مندی‌ها اضافه نکرده‌اید.",
  reviewOnlyBuyers: "فقط مشتریان این ملک امکان ثبت دیدگاه دارند.",
};

const restaurant: Terminology = {
  product: "غذا",
  products: "منو",
  price: "قیمت",
  cart: "سفارش",
  addProduct: "افزودن غذا",
  editProduct: "ویرایش غذا",
  addToCart: "افزودن به سفارش",
  addedToCart: "به سفارش اضافه شد ✓",
  removeProduct: "حذف غذا",
  viewProducts: "دیدن منو",
  allProducts: "همه منو",
  featuredProducts: "منوی منتخب",
  productName: "نام غذا",
  productImages: "تصاویر غذا",
  productDescription: "توضیحات غذا",
  productSpecs: "مواد تشکیل‌دهنده",
  showProduct: "نمایش غذا در منو",
  productCount: "غذا",
  emptyProducts: "هنوز غذایی در منو ثبت نشده است.",
  emptyCategory: "در این دسته‌بندی غذایی ثبت نشده است.",
  priceOnRequest: "قیمت استعلام شود",
  priceUnavailable: "قیمت در دسترس نیست",
  cartEmpty: "سفارش شما خالی است",
  goToCart: "رفتن به سفارش",
  backToCart: "بازگشت به سفارش",
  backToCatalog: "مشاهده منو",
  yourCart: "سفارش شما",
  itemsInCart: "غذا در سفارش",
  deletedProduct: "غذای حذف‌شده",
  manageProductsHint: "مشخصات، تصویر، قیمت و وضعیت نمایش غذاهای منو را مدیریت کنید.",
  categoryAttachHint: "دسته‌بندی‌های تو‌در‌تو بسازید و آن‌ها را به غذاهای منو متصل کنید.",
  productsRegistered: "غذاهای ثبت‌شده در منو",
  noWishlistItems: "هنوز غذایی به علاقه‌مندی‌ها اضافه نکرده‌اید.",
  reviewOnlyBuyers: "فقط سفارش‌دهندگان این غذا امکان ثبت دیدگاه دارند.",
};

export const TERMINOLOGY: Record<TerminologyKind, Terminology> = {
  ecommerce,
  clinic,
  real_estate: realEstate,
  restaurant,
};

export type TerminologyKey = keyof Terminology;
export type TerminologyFn = (key: TerminologyKey) => string;

const KIND_ALIASES: Record<string, TerminologyKind> = {
  psychology: "clinic",
  psychologist: "clinic",
  clinic: "clinic",
  health: "clinic",
  counseling: "clinic",
  consulting: "clinic",
  consultation: "clinic",
  "real-estate": "real_estate",
  real_estate: "real_estate",
  realestate: "real_estate",
  restaurant: "restaurant",
  food: "restaurant",
  cafe: "restaurant",
  "gold-jewelry": "ecommerce",
  gold: "ecommerce",
  ecommerce: "ecommerce",
};

const KEYWORD_KINDS: Array<[RegExp, TerminologyKind]> = [
  [/روان|مشاوره|کلینیک|درمان|سلامت/, "clinic"],
  [/املاک|ملک|مسکن/, "real_estate"],
  [/رستوران|کافه|غذا/, "restaurant"],
];

function normalize(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase().replace(/[\s]+/g, "_");
}

/**
 * Maps a tenant's business_type (and optionally its category) to a vocabulary.
 * Unknown or empty values fall back to the ecommerce vocabulary.
 */
export function resolveTerminologyKind(
  businessType: string | null | undefined,
  category?: string | null,
): TerminologyKind {
  for (const raw of [businessType, category]) {
    const value = normalize(raw);
    if (!value) continue;
    const alias =
      KIND_ALIASES[value] ?? KIND_ALIASES[value.replaceAll("_", "-")];
    if (alias) {
      return alias;
    }
    const keyword = KEYWORD_KINDS.find(([pattern]) => pattern.test(value));
    if (keyword) return keyword[1];
  }
  return "ecommerce";
}

export function getTerminology(
  businessType: string | null | undefined,
  category?: string | null,
): TerminologyFn {
  const dictionary = TERMINOLOGY[resolveTerminologyKind(businessType, category)];
  return (key) => dictionary[key];
}
