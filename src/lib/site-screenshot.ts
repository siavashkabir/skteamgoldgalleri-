import "server-only";

import { readEncryptedPlatformValue } from "@/lib/ai-gateway";

export const SITE_SCREENSHOT_TOKEN_KEY = "site_screenshot_token";
export const SITE_SCREENSHOT_ACCOUNT_KEY = "site_screenshot_account_id";

export type ScreenshotViewport = "desktop" | "mobile";

const VIEWPORTS: Record<ScreenshotViewport, { width: number; height: number; deviceScaleFactor: number }> = {
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1 },
  mobile: { width: 390, height: 844, deviceScaleFactor: 2 },
};

export class SiteScreenshotError extends Error {}

export async function readSiteScreenshotSettings(): Promise<{
  token: string | null;
  accountId: string | null;
}> {
  const [token, accountId] = await Promise.all([
    readEncryptedPlatformValue(SITE_SCREENSHOT_TOKEN_KEY).catch(() => null),
    readEncryptedPlatformValue(SITE_SCREENSHOT_ACCOUNT_KEY).catch(() => null),
  ]);
  return { token, accountId };
}

/**
 * گرفتن عکس از صفحهٔ زندهٔ سایت با سرویس «مرورگر ابری» کلودفلر.
 * این کار مرورگر واقعی را روی سرور کلودفلر اجرا می‌کند، نه در ورکر سایت.
 */
export async function captureSiteScreenshot({
  url,
  viewport,
  token,
  accountId,
}: {
  url: string;
  viewport: ScreenshotViewport;
  token: string;
  accountId: string;
}): Promise<{ bytes: Uint8Array; contentType: string }> {
  const body = JSON.stringify({
    url,
    viewport: VIEWPORTS[viewport],
    fullPage: false,
    cacheTTL: 0,
    gotoOptions: { waitUntil: "networkidle2", timeout: 20000 },
  });
  // نام قدیمی و نام تازهٔ این مسیر هر دو پذیرفته می‌شوند؛ اولی امتحان می‌شود.
  const paths = ["browser-rendering/screenshot", "browser-run/screenshot"];
  let lastError = "";
  for (const path of paths) {
    let response: Response;
    try {
      response = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/${path}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body,
          signal: AbortSignal.timeout(30000),
        },
      );
    } catch {
      lastError = "ارتباط با سرویس مرورگر ابری برقرار نشد.";
      continue;
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (response.ok && contentType.startsWith("image/")) {
      return {
        bytes: new Uint8Array(await response.arrayBuffer()),
        contentType: contentType.split(";")[0].trim() || "image/png",
      };
    }
    if (response.status === 404) {
      lastError = "مسیر سرویس مرورگر ابری پیدا نشد.";
      continue;
    }
    const failure = await readApiError(response);
    if (response.status === 401 || response.status === 403) {
      throw new SiteScreenshotError(
        "توکن کلودفلر برای گرفتن عکس از سایت مجاز نیست. توکنی با دسترسی Browser Rendering - Edit بساز.",
      );
    }
    throw new SiteScreenshotError(failure || "گرفتن عکس از صفحهٔ سایت انجام نشد.");
  }
  throw new SiteScreenshotError(lastError || "گرفتن عکس از صفحهٔ سایت انجام نشد.");
}

async function readApiError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as {
      errors?: Array<{ message?: string }>;
      error?: string;
    };
    const first = Array.isArray(data.errors) ? data.errors[0]?.message : "";
    return (first || data.error || "").slice(0, 300);
  } catch {
    return "";
  }
}
