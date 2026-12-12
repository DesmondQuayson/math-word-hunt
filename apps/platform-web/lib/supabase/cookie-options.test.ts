import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const createServerClient = vi.fn((_url: string, _key: string, _options: Record<string, unknown>) => ({
  auth: { getUser: vi.fn(async () => ({ data: { user: null } })) }
}));

vi.mock("server-only", () => ({}));
vi.mock("@supabase/ssr", () => ({ createServerClient }));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [], set: () => undefined }) }));
vi.mock("./public-config", () => ({
  getSupabasePublicConfig: () => ({ url: "https://example.supabase.co", publishableKey: "sb_publishable_test" })
}));
vi.mock("@/lib/environment/production-public", () => ({ isProductionPublicMode: () => false }));

const ORIGINAL_BASE_URL = process.env.APP_BASE_URL;

describe("Supabase auth cookie attributes", () => {
  beforeEach(() => {
    createServerClient.mockClear();
  });
  afterEach(() => {
    if (ORIGINAL_BASE_URL === undefined) delete process.env.APP_BASE_URL;
    else process.env.APP_BASE_URL = ORIGINAL_BASE_URL;
  });

  it("is HttpOnly, SameSite=Lax and Secure on an https origin", async () => {
    process.env.APP_BASE_URL = "https://mathnexa.com";
    const { supabaseAuthCookieOptions } = await import("./cookie-options");
    expect(supabaseAuthCookieOptions()).toEqual({ path: "/", sameSite: "lax", httpOnly: true, secure: true });
  });

  it("stays HttpOnly but not Secure on the local http origin", async () => {
    process.env.APP_BASE_URL = "http://127.0.0.1:3000";
    const { supabaseAuthCookieOptions } = await import("./cookie-options");
    expect(supabaseAuthCookieOptions()).toMatchObject({ httpOnly: true, secure: false });
  });

  it("does not override the library cookie lifetime", async () => {
    const { supabaseAuthCookieOptions } = await import("./cookie-options");
    expect(supabaseAuthCookieOptions()).not.toHaveProperty("maxAge");
  });

  it("is passed by the server client", async () => {
    process.env.APP_BASE_URL = "https://mathnexa.com";
    const { createServerSupabaseClient } = await import("./server");
    await createServerSupabaseClient();
    expect(createServerClient).toHaveBeenCalledTimes(1);
    expect(createServerClient.mock.calls[0]?.[2]).toMatchObject({ cookieOptions: { httpOnly: true, secure: true, sameSite: "lax" } });
  });

  it("is passed by the proxy session refresh", async () => {
    process.env.APP_BASE_URL = "https://mathnexa.com";
    const { refreshSupabaseSession } = await import("./proxy");
    const { NextRequest } = await import("next/server");
    await refreshSupabaseSession(new NextRequest("https://mathnexa.com/account"));
    expect(createServerClient).toHaveBeenCalledTimes(1);
    expect(createServerClient.mock.calls[0]?.[2]).toMatchObject({ cookieOptions: { httpOnly: true, secure: true, sameSite: "lax" } });
  });
});
