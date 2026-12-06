export function getZarinpalBaseUrl(): string {
  const sandbox = process.env.ZARINPAL_SANDBOX === "true";
  if (process.env.NODE_ENV === "production" && sandbox) {
    throw new Error("Zarinpal sandbox cannot be enabled in production.");
  }
  return sandbox
    ? "https://sandbox.zarinpal.com"
    : "https://payment.zarinpal.com";
}
