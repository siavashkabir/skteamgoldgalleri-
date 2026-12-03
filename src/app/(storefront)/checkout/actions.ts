"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getOptionalCustomerContext } from "@/lib/admin-context";
import { parseTenantModules } from "@/lib/tenant-modules";
import { getMarketPrices, getPurchasePrice } from "@/lib/market-prices";
import { getZarinpalBaseUrl } from "@/lib/zarinpal";

type CheckoutState = {
  error?: string;
  orderNumber?: string;
};

type SubmittedItem = {
  productId: string;
  quantity: number;
};

export async function continueToCheckout(): Promise<never> {
  const customer = await getOptionalCustomerContext();
  if (!customer) redirect("/login");
  const tenant = await db.execute({
    sql: "SELECT enabled_modules, template_id FROM tenants WHERE id = ?",
    args: [customer.tenantId],
  });
  const row = tenant.rows[0];
  if (
    !row ||
    !parseTenantModules(row.enabled_modules).includes("ecommerce") ||
    row.template_id === "corporate"
  ) {
    redirect("/");
  }
  redirect("/checkout");
}

export async function createMockOrder(
  _previousState: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  const customer = await getOptionalCustomerContext();
  if (!customer) {
    return { error: "برای ثبت سفارش، ابتدا وارد حساب کاربری خود شوید." };
  }

  const name = readText(formData, "customer_name");
  const phone = normalizeDigits(readText(formData, "customer_phone"));
  const city = readText(formData, "shipping_city");
  const address = readText(formData, "shipping_address");
  const postalCode = normalizeDigits(readText(formData, "shipping_postal_code"));

  if (!name || name.length > 120) {
    return { error: "نام و نام خانوادگی را وارد کنید." };
  }
  if (!/^[0-9+()\-\s]{8,25}$/.test(phone)) {
    return { error: "شماره تماس را به‌درستی وارد کنید." };
  }
  if (!city || city.length > 100) {
    return { error: "نام شهر را وارد کنید." };
  }
  if (!address || address.length > 1000) {
    return { error: "نشانی کامل را وارد کنید." };
  }
  if (postalCode && !/^[0-9-]{5,15}$/.test(postalCode)) {
    return { error: "کد پستی معتبر نیست." };
  }

  const submitted = parseItems(readText(formData, "items"));
  if (!submitted) {
    return { error: "سبد خرید معتبر نیست؛ لطفاً محصولات را دوباره بررسی کنید." };
  }
  const productIds = submitted.map((item) => item.productId);
  const productColumnsResult = await db.execute("PRAGMA table_info(products)");
  const productColumns = new Set(
    productColumnsResult.rows.map((row) => String(row.name)),
  );
  const nameColumn = productColumns.has("name") ? "name" : "title";
  const placeholders = productIds.map(() => "?").join(", ");
  const productsResult = await db.execute({
    sql: `SELECT id, tenant_id, ${nameColumn} AS product_name, price, weight,
                 ${productColumns.has("labor_percentage") ? "labor_percentage" : "NULL"} AS labor_percentage
          FROM products
          WHERE id IN (${placeholders}) AND is_visible = 1`,
    args: productIds,
  });
  const products = new Map(
    productsResult.rows.map((row) => [
      String(row.id),
      {
        tenantId: String(row.tenant_id),
        name: String(row.product_name ?? ""),
        price: Number(row.price),
        weight: row.weight === null ? 0 : Number(row.weight),
        laborPercentage:
          row.labor_percentage === null ? 0 : Number(row.labor_percentage),
      },
    ]),
  );
  if (products.size !== submitted.length) {
    return {
      error: "یک یا چند محصول دیگر در فروشگاه موجود یا قابل سفارش نیست.",
    };
  }

  const tenantIds = new Set([...products.values()].map((product) => product.tenantId));
  if (tenantIds.size !== 1) {
    return { error: "برای ثبت سفارش، محصولات باید از یک فروشگاه باشند." };
  }
  const tenantId = [...tenantIds][0];
  const tenantResult = await db.execute({
    sql: "SELECT id, name, status, enabled_modules, template_id FROM tenants WHERE id = ?",
    args: [tenantId],
  });
  const tenant = tenantResult.rows[0];
  if (!tenant) {
    return { error: "فروشگاه این سبد خرید دیگر در دسترس نیست." };
  }
  if (tenant.status === "suspended") {
    return { error: "این فروشگاه موقتاً بسته است و سفارش جدید نمی‌پذیرد." };
  }
  if (
    !parseTenantModules(tenant.enabled_modules).includes("ecommerce") ||
    tenant.template_id === "corporate"
  ) {
    return { error: "ثبت سفارش اینترنتی برای این فروشگاه فعال نیست." };
  }
  if (tenantId !== customer.tenantId) {
    return { error: "برای ثبت سفارش، باید وارد حساب مشتری همین فروشگاه شوید." };
  }

  const isGold = parseTenantModules(tenant.enabled_modules).includes(
    "gold_prices",
  );
  const requestHeaders = await headers();
  const requestHost =
    requestHeaders.get("x-forwarded-host")?.split(",")[0] ||
    requestHeaders.get("host");
  const requestProtocol =
    requestHeaders.get("x-forwarded-proto")?.split(",")[0] || "https";
  const requestOrigin = requestHost
    ? `${requestProtocol}://${requestHost}`
    : "http://localhost";
  let liveGoldPrice: number | null = null;
  if (isGold) {
    const quote = await getMarketPrices(tenantId);
    liveGoldPrice = getPurchasePrice(quote, "18K");
    if (liveGoldPrice === null) {
      return {
        error:
          "قیمت معتبر و تازه بازار دریافت نشد؛ برای حفظ حقوق مشتری، سفارش ثبت نشد. چند لحظه بعد دوباره تلاش کنید.",
      };
    }
  }

  let total = 0;
  for (const item of submitted) {
    const product = products.get(item.productId);
    if (
      !product ||
      !Number.isFinite(product.price) ||
      product.price <= 0 ||
      !Number.isFinite(product.weight)
    ) {
      return {
        error: "قیمت یا وزن یک محصول معتبر نیست؛ لطفاً با فروشگاه تماس بگیرید.",
      };
    }
    const unitPrice =
      isGold && liveGoldPrice !== null
        ? liveGoldPrice *
          product.weight *
          (1 + Math.max(0, product.laborPercentage || 0) / 100)
        : product.price;
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      return { error: "قیمت زنده محصول معتبر نیست؛ سفارش ثبت نشد." };
    }
    product.price = Math.round(unitPrice);
    total += unitPrice * item.quantity;
  }

  const couponCode = readText(formData, "coupon_code").toUpperCase();
  if (couponCode) {
    const couponResult = await db.execute({
      sql:`SELECT type, value, expires_at, minimum_total, usage_limit, used_count, is_active
           FROM coupons WHERE tenant_id=? AND upper(code)=? LIMIT 1`,
      args:[tenantId, couponCode],
    });
    const coupon = couponResult.rows[0];
    if (
      coupon &&
      Number(coupon.is_active) === 1 &&
      (!coupon.expires_at || new Date(String(coupon.expires_at)).getTime() >= Date.now()) &&
      (coupon.usage_limit === null || Number(coupon.used_count) < Number(coupon.usage_limit)) &&
      total >= Number(coupon.minimum_total)
    ) {
      const discount = coupon.type === "percent"
        ? total * Number(coupon.value) / 100
        : Number(coupon.value);
      total = Math.max(0, total - discount);
    }
  }

  let shippingCost = 0;
  const settingsResult = await db.execute({
    sql:"SELECT shipping_config, sms_api_key, sms_enabled, order_sms_template, zarinpal_enabled, zarinpal_merchant_id FROM tenant_settings WHERE tenant_id=?",
    args:[tenantId],
  });
  const settings = settingsResult.rows[0];
  if (settings?.shipping_config) {
    try {
      const shipping = JSON.parse(String(settings.shipping_config));
      const cityKey = Object.keys(shipping.by_city ?? {}).find(
        (key) => key.toLowerCase() === city.toLowerCase(),
      );
      shippingCost = cityKey
        ? Number(shipping.by_city[cityKey] ?? 0)
        : Number(shipping.presto ?? 0);
    } catch {}
  }
  total += shippingCost;

  const orderId = crypto.randomUUID();
  const shippingAddress = [address, city, postalCode && `کدپستی ${postalCode}`]
    .filter(Boolean)
    .join("، ");

  const transaction = await db.transaction("write");
  try {
    await transaction.execute({
      sql: `INSERT INTO tenant_orders
              (id, tenant_id, customer_id, status, total, customer_name,
               customer_phone, customer_address, shipping_city, shipping_postal_code)
            VALUES (?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?)`,
      args: [
        orderId,
        tenantId,
        customer.userId,
        total,
        name,
        phone,
        shippingAddress,
        city,
        postalCode || null,
      ],
    });
    for (const item of submitted) {
      const product = products.get(item.productId);
      if (!product) throw new Error("محصول سبد خرید پس از بررسی پیدا نشد.");
      await transaction.execute({
        sql: `INSERT INTO tenant_order_items
                (id, order_id, tenant_id, customer_id, product_id, quantity, unit_price)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [
          crypto.randomUUID(),
          orderId,
          tenantId,
          customer.userId,
          item.productId,
          item.quantity,
          product.price,
        ],
      });
    }
    await transaction.commit();
    const savedOrderId = orderId;
    if (settings?.sms_enabled === 1 && settings.sms_api_key) {
      try {
        const template = settings.order_sms_template || "سفارش شما به شماره {order} ثبت شد";
        await fetch(
          `https://api.kavenegar.com/v1/${encodeURIComponent(String(settings.sms_api_key))}/verify/lookup.json`,
          {
            method:"POST",
            headers:{"Content-Type":"application/x-www-form-urlencoded"},
            body:new URLSearchParams({
              receptor: phone,
              template: String(template),
              token: savedOrderId,
            }),
          },
        );
      } catch {}
    }
    if (
      settings?.zarinpal_enabled === 1 &&
      settings.zarinpal_merchant_id &&
      total > 0
    ) {
      try {
        const callbackUrl = new URL(
          "/api/payment/zarinpal/callback",
          requestOrigin,
        );
        callbackUrl.searchParams.set("order_id", savedOrderId);
        const response = await fetch(`${getZarinpalBaseUrl()}/pg/v4/payment/request.json`, {
          method:"POST",
          headers:{"Content-Type":"application/json"},
          body:JSON.stringify({
            merchant_id:String(settings.zarinpal_merchant_id),
            amount:Math.round(total),
            description:`پرداخت سفارش ${savedOrderId}`,
            callback_url:callbackUrl.toString(),
          }),
        });
        const payment = await response.json() as { data?: { authority?: string } };
        if (payment.data?.authority) {
          redirect(`${getZarinpalBaseUrl()}/pg/StartPay/${payment.data.authority}`);
        }
      } catch (error) {
        if (error instanceof Error && error.message === "NEXT_REDIRECT") throw error;
      }
    }
    return { orderNumber: savedOrderId };
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

function parseItems(value: string): SubmittedItem[] | null {
  if (!value || value.length > 10000) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 50) {
    return null;
  }

  const items = new Map<string, SubmittedItem>();
  for (const candidate of parsed) {
    if (!candidate || typeof candidate !== "object") {
      return null;
    }
    const item = candidate as Record<string, unknown>;
    if (
      typeof item.productId !== "string" ||
      item.productId.length < 1 ||
      item.productId.length > 64 ||
      !Number.isSafeInteger(item.quantity) ||
      Number(item.quantity) < 1 ||
      Number(item.quantity) > 20
    ) {
      return null;
    }
    const existing = items.get(item.productId);
    const quantity = Number(item.quantity) + (existing?.quantity ?? 0);
    if (quantity > 20) {
      return null;
    }
    items.set(item.productId, {
      productId: item.productId,
      quantity,
    });
  }
  return [...items.values()];
}

function readText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function normalizeDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));
}
