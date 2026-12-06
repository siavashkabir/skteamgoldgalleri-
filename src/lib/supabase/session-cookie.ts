import type { CookieOptions } from "@supabase/ssr";

export const SESSION_MODE_COOKIE = "sk_session_mode";

export function sessionCookieOptions(
  options: CookieOptions,
  mode: string | undefined,
): CookieOptions {
  if (mode !== "session" || options.maxAge === 0) return options;
  const sessionOptions = { ...options };
  delete sessionOptions.maxAge;
  delete sessionOptions.expires;
  return sessionOptions;
}
