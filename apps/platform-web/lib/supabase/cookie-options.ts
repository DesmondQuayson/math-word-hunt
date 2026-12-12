import { getAppBaseUrl } from "@/lib/auth/safe-redirect";

/**
 * Attributes for the Supabase auth cookies (`sb-<ref>-auth-token*`).
 *
 * `@supabase/ssr` defaults to `httpOnly: false` and no `Secure` flag so that a
 * browser client can read the session. This app never creates a browser
 * Supabase client: every Supabase call runs on the server (server components,
 * server actions, route handlers and proxy.ts). Keeping the defaults would
 * expose the access and refresh tokens to every script on the page (tag
 * manager tags, any future injection), which could mint sessions elsewhere.
 *
 * `maxAge` is deliberately left at the library default: how long a sign-in
 * lasts is decided by the Supabase Auth session settings, and changing the
 * cookie lifetime here would silently change that policy.
 */
export function supabaseAuthCookieOptions() {
  return {
    path: "/",
    sameSite: "lax" as const,
    httpOnly: true,
    secure: getAppBaseUrl().startsWith("https://")
  };
}
