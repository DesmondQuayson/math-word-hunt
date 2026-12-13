// @vitest-environment node
/**
 * Social campaign attribution keeps the tags of one of MathNexa's own posts in
 * an HttpOnly cookie, counts the landing in an aggregate, and sign-up stores the
 * campaign with the new account. It must be off unless the deployment enables
 * it, never be reachable cross-site, follow the ad-measurement consent rule,
 * count a post once per browser and day, keep nothing personal, and never
 * change what sign-up or Checkout does. These tests fail if any of that loosens.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type CookieOptions = { httpOnly?: boolean; secure?: boolean; sameSite?: string; path?: string; maxAge?: number };
const jar = new Map<string, string>();
const written: Array<{ name: string; value: string; options: CookieOptions }> = [];
const cookieStore = {
  get: (name: string) => jar.has(name) ? { name, value: jar.get(name)! } : undefined,
  set: (name: string, value: string, options: CookieOptions) => {
    written.push({ name, value, options });
    if (options.maxAge === 0) jar.delete(name); else jar.set(name, value);
  }
};
let requestHeaders = new Headers();
const rpc = vi.fn();
const getUser = vi.fn();

vi.mock("next/headers", () => ({ cookies: async () => cookieStore, headers: async () => requestHeaders }));
vi.mock("@/lib/supabase/service", () => ({ createServiceSupabaseClient: () => ({ rpc }) }));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabaseClient: async () => ({ auth: { getUser } }) }));

import { DELETE as deleteAdMeasurement } from "@/app/api/ad-click/route";
import { POST } from "@/app/api/campaign-landing/route";
import { campaignCookieValue, campaignVisit, rememberCampaignForAccount } from "@/lib/analytics/campaign-attribution";
import { decodeCampaignCookie } from "@/lib/analytics/campaign-cookie";
import { CAMPAIGN_COOKIE } from "@/lib/analytics/campaign-measurement";

const USER_ID = "90000000-0000-4000-8000-000000000002";
const POST_TAGS = { utm_source: "facebook", utm_medium: "social", utm_campaign: "daily_video_2026-12-19", utm_content: "037-turnaround-multiplication" };
const originalEnvironment = { ...process.env };
const post = (body: unknown, headers: Record<string, string> = {}) => POST(new Request("https://mathnexa.com/api/campaign-landing", {
  method: "POST",
  headers: { "content-type": "application/json", "sec-fetch-site": "same-origin", "x-vercel-ip-country": "US", ...headers },
  body: typeof body === "string" ? body : JSON.stringify(body)
}));
const countCalls = () => rpc.mock.calls.filter(([name]) => name === "count_campaign_landing");

beforeEach(() => {
  jar.clear();
  written.length = 0;
  rpc.mockReset();
  rpc.mockResolvedValue({ data: "stored", error: null });
  getUser.mockReset();
  getUser.mockResolvedValue({ data: { user: null } });
  requestHeaders = new Headers({ "x-vercel-ip-country": "US" });
  process.env.MVH_APP_ENVIRONMENT = "production-platform";
  process.env.MVH_CAMPAIGN_ATTRIBUTION = "enabled";
  process.env.VERCEL = "1";
  process.env.APP_BASE_URL = "https://mathnexa.com";
});
afterEach(() => { process.env = { ...originalEnvironment }; vi.useRealTimers(); });

describe("campaign landing", () => {
  it("does not exist unless MVH_CAMPAIGN_ATTRIBUTION=enabled", async () => {
    delete process.env.MVH_CAMPAIGN_ATTRIBUTION;
    expect((await post(POST_TAGS)).status).toBe(404);
    process.env.MVH_CAMPAIGN_ATTRIBUTION = "true";
    expect((await post(POST_TAGS)).status).toBe(404);
    expect(written).toHaveLength(0);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("does not exist outside the production platform", async () => {
    process.env.MVH_APP_ENVIRONMENT = "local";
    expect((await post(POST_TAGS)).status).toBe(404);
  });

  it("refuses a cross-site request", async () => {
    expect((await post(POST_TAGS, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect(written).toHaveLength(0);
  });

  it("keeps the post in an HttpOnly, Secure, SameSite=Lax cookie for 30 days and counts one landing", async () => {
    const response = await post(POST_TAGS);
    expect(response.status).toBe(204);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(written).toHaveLength(1);
    expect(written[0]).toMatchObject({ name: CAMPAIGN_COOKIE, options: { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 30 * 24 * 60 * 60 } });
    expect(decodeCampaignCookie(written[0]!.value)).toMatchObject({ source: "facebook", medium: "social", campaign: "daily_video_2026-12-19", content: "037-turnaround-multiplication" });
    expect(countCalls()).toHaveLength(1);
    expect(countCalls()[0]![1]).toMatchObject({ p_source: "facebook", p_campaign: "daily_video_2026-12-19", p_content: "037-turnaround-multiplication" });
    expect(countCalls()[0]![1].p_day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("counts the same post once per browser and US Central day, and a different post again", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-19T23:10:00.000Z")); // 5:10 PM in Chicago
    await post(POST_TAGS);
    await post(POST_TAGS);
    expect(countCalls()).toHaveLength(1);
    await post({ ...POST_TAGS, utm_content: "038-other-lesson" });
    expect(countCalls()).toHaveLength(2);
    vi.setSystemTime(new Date("2026-12-20T07:00:00.000Z")); // 1:00 AM the next day in Chicago
    await post({ ...POST_TAGS, utm_content: "038-other-lesson" });
    expect(countCalls()).toHaveLength(3);
  });

  it("keeps and counts nothing where measurement is not allowed, and clears what was kept", async () => {
    jar.set(CAMPAIGN_COOKIE, campaignCookieValue(campaignVisit({ source: "facebook", medium: null, campaign: "earlier", content: null })));
    await post(POST_TAGS, { "x-vercel-ip-country": "DE" });
    expect(jar.has(CAMPAIGN_COOKIE)).toBe(false);
    await post(POST_TAGS, { "sec-gpc": "1" });
    jar.set("mathnexa-ad-choice", "opt-out");
    await post(POST_TAGS);
    expect(jar.has(CAMPAIGN_COOKIE)).toBe(false);
    expect(countCalls()).toHaveLength(0);
  });

  it("ignores anything that is not a valid post tag, and never stores a personal value", async () => {
    for (const body of [
      "not json",
      "x".repeat(2000),
      { utm_source: "facebook" },
      { utm_source: "newsletter", utm_campaign: "daily_video_2026-12-19" },
      { utm_source: "facebook", utm_campaign: "jane@example.com" }
    ]) {
      expect((await post(body)).status).toBe(204);
    }
    expect(written).toHaveLength(0);
    expect(rpc).not.toHaveBeenCalled();
    await post({ ...POST_TAGS, utm_content: "jane@example.com", utm_medium: "Jane Doe" });
    expect(decodeCampaignCookie(written[0]!.value)).toMatchObject({ medium: null, content: null });
  });
});

describe("campaign kept with the account", () => {
  const keep = () => jar.set(CAMPAIGN_COOKIE, campaignCookieValue(campaignVisit({ source: "instagram", medium: "social", campaign: "daily_video_2026-12-19", content: "037-turnaround-multiplication" })));

  it("stores the campaign at sign-up and then clears the browser copy", async () => {
    keep();
    await rememberCampaignForAccount(USER_ID, "sign-up");
    expect(rpc).toHaveBeenCalledWith("store_campaign_attribution", expect.objectContaining({
      p_user_id: USER_ID, p_source: "instagram", p_medium: "social", p_campaign: "daily_video_2026-12-19", p_content: "037-turnaround-multiplication", p_capture_point: "sign-up"
    }));
    expect(jar.has(CAMPAIGN_COOKIE)).toBe(false);
  });

  it("keeps the browser copy when the account could not take it", async () => {
    keep();
    rpc.mockResolvedValue({ data: "ineligible", error: null });
    await rememberCampaignForAccount(USER_ID, "checkout");
    expect(jar.has(CAMPAIGN_COOKIE)).toBe(true);
  });

  it("does nothing when the feature is off, there is no user, or consent says no", async () => {
    keep();
    delete process.env.MVH_CAMPAIGN_ATTRIBUTION;
    await rememberCampaignForAccount(USER_ID, "sign-up");
    process.env.MVH_CAMPAIGN_ATTRIBUTION = "enabled";
    await rememberCampaignForAccount(null, "sign-up");
    expect(rpc).not.toHaveBeenCalled();
    requestHeaders = new Headers({ "x-vercel-ip-country": "US", "sec-gpc": "1" });
    await rememberCampaignForAccount(USER_ID, "sign-up");
    expect(rpc).not.toHaveBeenCalled();
    expect(jar.has(CAMPAIGN_COOKIE)).toBe(false);
  });

  it("never throws into sign-up or Checkout", async () => {
    keep();
    rpc.mockRejectedValue(new Error("database down"));
    await expect(rememberCampaignForAccount(USER_ID, "sign-up")).resolves.toBeUndefined();
  });

  it("is forgotten, in the browser and with the account, when measurement is turned off", async () => {
    keep();
    getUser.mockResolvedValue({ data: { user: { id: USER_ID } } });
    const response = await deleteAdMeasurement(new Request("https://mathnexa.com/api/ad-click", { method: "DELETE", headers: { "sec-fetch-site": "same-origin" } }));
    expect(response.status).toBe(204);
    expect(jar.has(CAMPAIGN_COOKIE)).toBe(false);
    expect(rpc).toHaveBeenCalledWith("erase_campaign_attribution", { p_user_id: USER_ID });
    expect(rpc).toHaveBeenCalledWith("erase_ad_click_attribution", { p_user_id: USER_ID });
  });
});
