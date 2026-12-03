export type TerminologyKind =
  | "product"
  | "gold"
  | "service"
  | "booking"
  | "food"
  | "real_estate"
  | "repair"
  | "printing";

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

function makeTerminology(
  values: Partial<Terminology> & Pick<Terminology, "product" | "products" | "price" | "cart">,
): Terminology {
  const { product, products, price, cart } = values;
  return {
    ...values,
    addProduct: `افزودن ${product}`,
    editProduct: `ویرایش ${product}`,
    addToCart: `افزودن به ${cart}`,
    addedToCart: `به ${cart} اضافه شد ✓`,
    removeProduct: `حذف ${product}`,
    viewProducts: `دیدن ${products}`,
    allProducts: `همه ${products}`,
    featuredProducts: `${products} منتخب`,
    productName: `نام ${product}`,
    productImages: `تصاویر ${product}`,
    productDescription: `توضیحات ${product}`,
    productSpecs: `مشخصات ${product}`,
    showProduct: `نمایش ${product} در وب‌سایت`,
    productCount: product,
    emptyProducts: `هنوز ${product}ی ثبت نشده است.`,
    emptyCategory: `در این دسته‌بندی ${product}ی ثبت نشده است.`,
    priceOnRequest: `${price} استعلام شود`,
    priceUnavailable: `${price} در دسترس نیست`,
    cartEmpty: `${cart} شما خالی است`,
    goToCart: `رفتن به ${cart}`,
    backToCart: `بازگشت به ${cart}`,
    backToCatalog: `مشاهده ${products}`,
    yourCart: `${cart} شما`,
    itemsInCart: `${product} در ${cart}`,
    deletedProduct: `${product} حذف‌شده`,
    manageProductsHint: `مشخصات، تصویر، ${price} و وضعیت نمایش ${products} را مدیریت کنید.`,
    categoryAttachHint: `دسته‌بندی‌ها را بسازید و آن‌ها را به ${products} متصل کنید.`,
    productsRegistered: `${products} ثبت‌شده`,
    noWishlistItems: `هنوز موردی به علاقه‌مندی‌ها اضافه نکرده‌اید.`,
    reviewOnlyBuyers: `فقط مشتریان این مورد امکان ثبت دیدگاه دارند.`,
  };
}

export const TERMINOLOGY: Record<TerminologyKind, Terminology> = {
  product: makeTerminology({ product: "کالا", products: "کالاها", price: "قیمت کالا", cart: "سبد خرید" }),
  gold: makeTerminology({
    product: "کالا",
    products: "کالاها",
    price: "قیمت کالا",
    cart: "سبد خرید",
    productSpecs: "عیار، وزن و مشخصات کالا",
  }),
  service: makeTerminology({ product: "خدمت", products: "خدمات", price: "هزینه خدمت", cart: "درخواست خدمت" }),
  booking: makeTerminology({
    product: "خدمت",
    products: "خدمات و جلسات",
    price: "تعرفه مشاوره",
    cart: "رزرو نوبت",
  }),
  food: makeTerminology({
    product: "غذا/نوشیدنی",
    products: "منو",
    price: "قیمت منو",
    cart: "سفارش آنلاین",
  }),
  real_estate: makeTerminology({
    product: "ملک",
    products: "املاک",
    price: "ودیعه و اجاره",
    cart: "درخواست مشاوره ملک",
  }),
  repair: makeTerminology({
    product: "خدمات تعمیرگاهی",
    products: "خدمات تعمیرگاه",
    price: "هزینه تعمیر",
    cart: "درخواست تعمیر",
  }),
  printing: makeTerminology({
    product: "سفارش چاپ",
    products: "سفارش‌های چاپ",
    price: "هزینه چاپ",
    cart: "درخواست چاپ",
  }),
};

export type TerminologyKey = keyof Terminology;
export type TerminologyFn = (key: TerminologyKey) => string;

const normalize = (value: string | null | undefined) =>
  (value ?? "").trim().toLowerCase().replaceAll("-", "_").replaceAll(" ", "_");

export function resolveTerminologyKind(
  businessType: string | null | undefined,
  category?: string | null,
): TerminologyKind {
  for (const raw of [businessType, category]) {
    const value = normalize(raw);
    if (!value) continue;
    if (/سیم.?پیچ|auto_?electrical|تعمیرگاه|جلو بندی|باطری|گیربکس|auto_repair/.test(value)) return "repair";
    if (/روان|مشاوره|psychology|clinic|physio|beauty|آرایش|پزشک/.test(value)) return "booking";
    if (/رستوران|کافه|فست.?فود|restaurant|fast_food|cafe/.test(value)) return "food";
    if (/املاک|ملک|real_estate/.test(value)) return "real_estate";
    if (/چاپ|پرینت|printing/.test(value)) return "printing";
    if (/طلا|gold|jewelry/.test(value)) return "gold";
  }
  return "product";
}

export function getTerminology(
  businessType: string | null | undefined,
  category?: string | null,
  overrides?: Partial<Terminology>,
): TerminologyFn {
  const dictionary = {
    ...TERMINOLOGY[resolveTerminologyKind(businessType, category)],
  };
  for (const [key, value] of Object.entries(overrides ?? {})) {
    if (value) dictionary[key as TerminologyKey] = value;
  }
  return (key) => dictionary[key];
}
