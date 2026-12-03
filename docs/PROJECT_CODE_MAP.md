# نقشه کد پروژه

آخرین به‌روزرسانی: ۲۰۲۶-۱۲-۰۳

این سند برای پیدا کردن سریع مالکیت خطا تهیه شده است. برای شماره خط به‌روز،
در VS Code فایل را باز کنید یا فرمان زیر را اجرا کنید:

```bash
rg -n "نام_تابع_یا_رشته" src scripts tests
```

شماره خط‌ها عمداً به‌صورت نماد/تابع ثبت شده‌اند تا با تغییرات بعدی بی‌اعتبار نشوند.

## 1. نقطه‌های ورود اصلی

| مسیر | فایل | مسئولیت |
|---|---|---|
| همه درخواست‌ها | [src/proxy.ts](../src/proxy.ts) | host → tenant، rewrite دامنه، ۳۰۸ پاک‌سازی slug، محدودیت master-admin، session |
| صفحه ریشه | [src/app/page.tsx](../src/app/page.tsx) | فروشگاه دامنه tenant یا ورود به پنل پلتفرم |
| layout عمومی | [src/app/layout.tsx](../src/app/layout.tsx) | HTML، providerها و metadata عمومی |
| storefront root | [src/app/(storefront)/layout.tsx](../src/app/(storefront)/layout.tsx) | provider سبد خرید و storefront |
| فروشگاه route | [src/app/(storefront)/[tenant_slug]/layout.tsx](../src/app/(storefront)/[tenant_slug]/layout.tsx) | بارگذاری tenant، frame و page view |
| داشبورد tenant | [src/app/admin/layout.tsx](../src/app/admin/layout.tsx) | احراز هویت و ناوبری ادمین |
| مستر ادمین | [src/app/master-admin/page.tsx](../src/app/master-admin/page.tsx) | مدیریت tenantها، برند، AI و ابزارها |

## 2. دامنه و URL چندفروشگاهی

| مشکل احتمالی | محل بررسی | نماد/رفتار |
|---|---|---|
| دامنه tenant resolve نمی‌شود | [src/lib/tenant-domain-resolver.ts](../src/lib/tenant-domain-resolver.ts) | `resolveTenantDomain` |
| نتیجه دامنه کش نمی‌شود | [src/lib/tenant-domain-cache.ts](../src/lib/tenant-domain-cache.ts) | `createTenantDomainCache`؛ TTL=60s و negative cache |
| slug در address bar دیده می‌شود | [src/proxy.ts](../src/proxy.ts) | `hasStoreSlug` و `NextResponse.redirect(..., 308)` |
| rewrite درست نیست | [src/proxy.ts](../src/proxy.ts) | `rewriteUrl.pathname` و `x-tenant-slug` |
| لینک storefront slug دارد | [src/lib/tenant-href.ts](../src/lib/tenant-href.ts) | `tenantHref` |
| tenant از request غلط است | [src/lib/request-store.ts](../src/lib/request-store.ts) | `getRequestStoreSlug` |
| دامنه در SEO اشتباه است | [src/lib/storefront-seo.ts](../src/lib/storefront-seo.ts) | `storefrontOrigin` و `storefrontMetadata` |
| اطلاعات tenant از DB نمی‌آید | [src/lib/storefront-data.ts](../src/lib/storefront-data.ts) | `getStoreBySlug`, `getStoreSlugByDomain`, catalog |
| دامنه به Worker بازگشته | جست‌وجوی `workers.dev` | باید فقط در تعریف skip/404 وجود داشته باشد، نه URL تولیدی |

دامنه Master فقط `PLATFORM_HOSTNAME` است و در production مقدار پیش‌فرض
`panel.skteam.ir` دارد. دامنه tenant برای `/master-admin` پاسخ ۴۰۴ می‌دهد.

## 3. Storefront و تجربه مشتری

| بخش | فایل‌ها | نکته دیباگ |
|---|---|---|
| هدر، منو، جست‌وجو و قیمت | `src/app/(storefront)/storefront-header.tsx` | `tenantHref`، `LivePriceWidget` |
| فوتر و شبکه‌های اجتماعی | `src/app/(storefront)/storefront-footer.tsx` | اعتبار پلتفرم tenant ندارد |
| frame، banner و AI chat | `src/app/(storefront)/storefront-frame.tsx` | `MarketPriceGate` و فعال‌سازی AI |
| صفحه خانه tenant | `src/app/(storefront)/[tenant_slug]/page.tsx` | hero، modules، catalog، booking |
| فهرست محصولات | `src/app/(storefront)/product-catalog.tsx` | لینک‌ها، فیلتر category و `ProductCard` |
| جزئیات محصول | `src/app/(storefront)/[tenant_slug]/products/[productId]/page.tsx` | metadata، محصول، نظر و ورود |
| سبد خرید client | `src/app/(storefront)/storefront-provider.tsx` | local state، tenant isolation |
| صفحه سبد | `src/app/(storefront)/cart/` | نمایش، کوپن و ادامه checkout |
| checkout | `src/app/(storefront)/checkout/actions.ts` | سفارش، قیمت Gold، کوپن، پرداخت |
| علاقه‌مندی‌ها | `src/app/(storefront)/wishlist/` | auth، React Suspense |
| سفارش اختصاصی | `src/app/(storefront)/custom-order/` | auth، upload، Suspense |
| مقاله | `src/app/(storefront)/[tenant_slug]/articles/` | list/detail و لینک بدون slug دامنه |
| ریلز | `src/app/(storefront)/[tenant_slug]/reels/` | نمایش محتوا |

## 4. ورود، ثبت‌نام و session

| مشکل | محل |
|---|---|
| tenant اشتباه در login | `src/app/login/page.tsx` → `getRequestStoreSlug` |
| ورود و redirect مشتری | `src/app/login/login-form.tsx` → `safeRedirectPath` |
| ثبت‌نام tenant | `src/app/register/actions.ts` → tenant فقط از host |
| فرم ثبت‌نام | `src/app/register/register-form.tsx` |
| session فعالیت/remember | `src/lib/session-policy.ts` |
| cookieهای Supabase | `src/lib/supabase/server.ts` |
| impersonation مستر | `src/lib/admin-impersonation.ts` |

URLهای tenant دیگر `?tenant=<slug>` یا `?next=/<slug>` ندارند.

## 5. هوش مصنوعی

| بخش | فایل | منطق |
|---|---|---|
| انتخاب provider/model | `src/lib/ai-gateway.ts` | `resolveTenantProviders`, `generateWithFallback` |
| مدل APInex پویا | `src/lib/ai-gateway.ts` | catalog، fallback روی ۴۰۲/۴۰۳/مدل ناموجود |
| تنظیمات tenant AI | `src/lib/tenant-ai.ts` | `TenantAiConfig`, parser و defaultها |
| prompt عمومی | `src/lib/tenant-ai-prompts.ts` | `buildTenantAiInstructions` |
| prompt تولید محتوا | `src/lib/tenant-ai-prompts.ts` | `buildTenantContentInstructions` |
| چت عمومی مشتری | `src/app/api/ai/chat/route.ts` | context، محدودیت روزانه، reset و booking |
| تولید محتوا ادمین | `src/app/api/ai/generate/route.ts` | article/product/reel |
| API سازگار OpenAI | `src/app/api/ai/v1/chat/completions/route.ts` | `/chat/completions` |
| UI چت | `src/app/(storefront)/storefront-assistant.tsx` | حافظه UI، reset و visitor |
| فرم Master AI | `src/app/master-admin/ai-provider-fields.tsx` | prompt، دامنه، سقف، booking |
| APInex سراسری | `src/app/master-admin/platform-ai-settings-form.tsx` | key، model list، auto-free |

### منطق حافظه چت

- visitor/customer روی conversation مالکیت دارد.
- ۱۸ پیام ذخیره‌شده برای بازیابی UI خوانده می‌شود.
- مدل فقط هنگام اشاره صریح به «قبلی/همان/ادامه» حداکثر ۸ پیام زمینه می‌گیرد.
- «گفت‌وگوی جدید» منطق مدل را reset می‌کند، اما سقف روزانه server-side را دور نمی‌زند.
- حالت business/broad به کاتالوگ محدود نیست؛ کاتالوگ فقط برای خرید/قیمت/موجودی تزریق می‌شود.

## 6. رزرو و نوبت‌دهی

| فایل | مسئولیت |
|---|---|
| `src/lib/booking.ts` | validation و ثبت درخواست مشترک |
| `src/app/(storefront)/[tenant_slug]/booking-actions.ts` | فرم وب |
| `src/app/(storefront)/[tenant_slug]/booking-form.tsx` | UI فرم |
| `src/app/api/ai/chat/route.ts` → `handleBookingConfirmation` | رزرو از چت پس از تأیید صریح |
| `src/app/admin/bookings/page.tsx` | زمان پیشنهادی، source، tracking code |
| `src/app/admin/bookings/actions.ts` | تغییر وضعیت |

شرط کار AI booking:

1. ماژول `booking` یا `tourism` فعال باشد.
2. `allowAiBooking` در تنظیمات AI فعال باشد.
3. مشتری عبارت «بله، ثبت شود» یا معادل را تأیید کند.

زمان پیشنهادی قطعی نیست تا مدیر وضعیت را تغییر دهد.

## 7. قیمت بازار و ارزها

| فایل | مسئولیت |
|---|---|
| `src/lib/market-prices.ts` | منبع مشترک قیمت، timeout، fallback، cache و stale |
| `src/app/api/tgju/route.ts` | API عمومی prices |
| `src/app/api/live-prices/route.ts` | re-export API |
| `src/app/(storefront)/market-price-context.tsx` | refresh client برای tenant |
| `src/app/(storefront)/live-price-widget.tsx` | نمایش مستقل هر ارز |
| `src/app/(storefront)/checkout/actions.ts` | قیمت خرید بدون self-HTTP-call |
| `src/app/master-admin/theme-settings-fields.tsx` | ارزها و override دستی |
| `src/app/admin/settings/` | انتخاب ارز tenant admin |

حداکثر عمر:

- طلا: ۳۰ دقیقه
- ارز: ۶ ساعت

اگر مقدار از این سقف قدیمی‌تر باشد در checkout با `getPurchasePrice` رد می‌شود.
نما widget می‌تواند آیتم‌های معتبر جزئی را نمایش دهد.

## 8. پایگاه داده

کلاینت مشترک: [src/lib/db.ts](../src/lib/db.ts)

جدول‌های کلیدی:

- `tenants`: تنظیم tenant، modules، theme، persona و ارزها
- `products`, `categories`: کاتالوگ
- `profiles`, `wishlist`, `tenant_cart_items`
- `tenant_orders`, `tenant_order_items`
- `bookings`: رزرو؛ شامل `booking_time`, `notes`, `source`, `conversation_id`
- `ai_providers`: providerهای tenant
- `ai_conversations`, `ai_messages`: حافظه چت
- `market_prices`: آخرین قیمت خوب
- `market_price_overrides`: قیمت دستی tenant
- `platform_settings`: برند و APInex سراسری

## 9. Migrationها

| script | کاربرد |
|---|---|
| `scripts/init-db.mjs` | ساخت schema پایه |
| `scripts/migrate-ai-persona.mjs` | ستون `ai_config` |
| `scripts/migrate-ai-bookings.mjs` | فیلدهای رزرو AI |
| `scripts/migrate-market-prices.mjs` | جدول cache و override |
| `scripts/migrate-auto-parts-currencies.mjs` | اصلاح ارزهای auto-parts |

همه migrationهای جدید idempotent هستند. برای rollback، قبل از دست‌کاری schema نسخه
پشتیبان Turso گرفته شود؛ drop/column حذف به‌صورت خودکار انجام نمی‌شود.

## 10. Master admin

| بخش | فایل |
|---|---|
| ایجاد/ویرایش tenant | `src/app/master-admin/add-tenant-dialog.tsx`, `edit-tenant-dialog.tsx` |
| actionهای ذخیره | `src/app/master-admin/actions.ts` |
| modules و business type | `src/app/master-admin/business-modules-fields.tsx` |
| theme/ارز/override | `src/app/master-admin/theme-settings-fields.tsx` |
| tabها | `src/app/master-admin/tenant-form-tabs.tsx` |
| lock scroll/history modal | `src/app/master-admin/use-history-dialog.ts` |

قانون modal:

- فقط body مودال `overflow-y-auto` دارد.
- overlay دارای `overflow-hidden` است.
- ارتفاع: `max-h-[calc(100dvh-2rem)]`
- body هنگام بازشدن مودال lock می‌شود.

## 11. پرداخت و امنیت

- `src/app/api/fix-db/route.ts`: فقط `POST` و مستر ادمین.
- `src/lib/zarinpal.ts`: انتخاب `ZARINPAL_SANDBOX`.
- production با `ZARINPAL_SANDBOX=true` به‌طور صریح خطا می‌دهد.
- request پرداخت: `src/app/(storefront)/checkout/actions.ts`
- verify پرداخت: `src/app/api/payment/zarinpal/callback/route.ts`
- هیچ secret در client bundle نباشد؛ API keyهای AI به‌صورت رمزگذاری‌شده ذخیره می‌شوند.

## 12. رفع خطا: از symptom به فایل

| نشانه | شروع بررسی |
|---|---|
| slug در URL tenant | `src/proxy.ts` → `src/lib/tenant-href.ts` |
| دامنه tenant به صفحه دیگری می‌رود | `resolveTenantDomain` و جدول `tenants.domain` |
| login برند غلط دارد | `src/app/login/page.tsx` و `getRequestStoreSlug` |
| master-admin روی tenant باز می‌شود | `src/proxy.ts` و `PLATFORM_HOSTNAME` |
| قیمت بازار همه پنهان می‌شود | `src/lib/market-prices.ts` و `live-price-widget.tsx` |
| قیمت طلا برای سفارش stale است | `getPurchasePrice` در `market-prices.ts` |
| ارز auto-parts نیست | `enabled_currencies` و migration مربوط |
| AI فقط محصولات را می‌شمارد | `buildTenantAiInstructions` و `GET/POST /api/ai/chat` |
| AI تاریخچه نامرتبط می‌گیرد | `shouldUseConversationHistory` |
| رزرو در پنل نیست | `handleBookingConfirmation` → `createBookingRequest` |
| مودال دو scrollbar دارد | `add-tenant-dialog`, `edit-tenant-dialog`, `use-history-dialog` |
| زرین‌پال sandbox در production است | `ZARINPAL_SANDBOX` و `getZarinpalBaseUrl` |

## 13. فرمان‌های کنترل نهایی

```bash
npx tsc --noEmit --pretty false
npx eslint src tests scripts --ext .ts,.tsx,.mjs
node --test tests/*.test.mjs
npm run build
git diff --check
```

تست مستقیم `onboarding-theme.test.mjs` از یک loader CommonJS سفارشی استفاده می‌کند
و باید هنگام افزودن alias جدید، mock/resolver آن تست نیز به‌روزرسانی شود.
