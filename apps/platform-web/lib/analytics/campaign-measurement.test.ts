// @vitest-environment node
import { describe, expect, it } from "vitest";

import { campaignSourceClass, classifyEntrySource } from "./attribution";
import { isCampaignAttributionEnabled } from "./campaign-attribution-config";
import { decodeCampaignCookie, encodeCampaignCookie } from "./campaign-cookie";
import { CAMPAIGN_LIFETIME_SECONDS, readCampaignTouch, readCampaignVisit, sameCampaign } from "./campaign-measurement";

const DAILY = "utm_source=facebook&utm_medium=social&utm_campaign=daily_video_2026-12-19&utm_content=037-turnaround-multiplication";

describe("campaign tags", () => {
  it("reads the tags of a daily lesson post", () => {
    expect(readCampaignTouch(new URLSearchParams(DAILY))).toEqual({
      source: "facebook", medium: "social", campaign: "daily_video_2026-12-19", content: "037-turnaround-multiplication"
    });
    expect(readCampaignTouch({ utm_source: " IG ", utm_campaign: "Daily_Video_2026-12-19" })).toEqual({ source: "instagram", medium: null, campaign: "daily_video_2026-12-19", content: null });
  });

  it("needs a known social source and a valid campaign", () => {
    for (const query of [
      "utm_campaign=daily_video_2026-12-19",
      "utm_source=google&utm_campaign=daily_video_2026-12-19",
      "utm_source=newsletter&utm_campaign=daily_video_2026-12-19",
      "utm_source=facebook",
      "utm_source=facebook&utm_campaign=",
      "utm_source=facebook&utm_campaign=-starts-with-dash",
      "utm_source=facebook&utm_campaign=" + "a".repeat(65)
    ]) expect(readCampaignTouch(new URLSearchParams(query)), query).toBeNull();
    expect(readCampaignTouch({ utm_source: "constructor", utm_campaign: "x" })).toBeNull();
    expect(readCampaignTouch({ utm_source: "__proto__", utm_campaign: "x" })).toBeNull();
  });

  it("never lets anything that could identify a person through", () => {
    const personal = ["jane@example.com", "jane%40example.com", "Jane Doe", "jane.doe", "eyJhbGciOiJIUzI1NiJ9.e30.x", "a+b", "x/y"];
    for (const value of personal) {
      expect(readCampaignTouch({ utm_source: "facebook", utm_campaign: value }), value).toBeNull();
      expect(readCampaignTouch({ utm_source: "facebook", utm_campaign: "ok", utm_content: value })?.content, value).toBeNull();
      expect(readCampaignTouch({ utm_source: "facebook", utm_campaign: "ok", utm_medium: value })?.medium, value).toBeNull();
    }
  });

  it("keeps the existing entry-source classes", () => {
    expect(campaignSourceClass("FB")).toBe("facebook");
    expect(campaignSourceClass("twitter")).toBe("x");
    expect(campaignSourceClass("hasOwnProperty")).toBeNull();
    expect(campaignSourceClass("google")).toBeNull();
    expect(classifyEntrySource(`?${DAILY}`, "", "mathnexa.com")).toBe("facebook");
    expect(classifyEntrySource("?gclid=Cj0KCQjwTEST1234567890&utm_source=facebook", "", "mathnexa.com")).toBe("google-ads");
    expect(classifyEntrySource("?utm_source=valueOf", "https://www.bing.com/", "mathnexa.com")).toBe("bing");
  });

  it("compares posts by every tag", () => {
    const a = readCampaignTouch(new URLSearchParams(DAILY))!;
    expect(sameCampaign(a, { ...a })).toBe(true);
    expect(sameCampaign(a, { ...a, content: "038-other" })).toBe(false);
    expect(sameCampaign(a, { ...a, source: "instagram" })).toBe(false);
  });
});

describe("campaign cookie", () => {
  const now = new Date("2026-12-19T23:30:00.000Z");
  const visit = { source: "facebook" as const, medium: "social", campaign: "daily_video_2026-12-19", content: "037-turnaround-multiplication", landedAt: now.toISOString() };

  it("round-trips a visit", () => {
    expect(decodeCampaignCookie(encodeCampaignCookie(visit), now)).toEqual(visit);
  });

  it("treats a tampered, oversized, future or expired value as absent", () => {
    const tampered = Buffer.from(JSON.stringify({ s: "facebook", m: null, c: "jane@example.com", n: null, t: now.toISOString() })).toString("base64url");
    expect(decodeCampaignCookie(tampered, now)).toBeNull();
    expect(decodeCampaignCookie("not-base64-json", now)).toBeNull();
    expect(decodeCampaignCookie("x".repeat(2000), now)).toBeNull();
    expect(decodeCampaignCookie(encodeCampaignCookie({ ...visit, landedAt: "2026-12-20T01:00:00.000Z" }), now)).toBeNull();
    const old = new Date(now.getTime() - (CAMPAIGN_LIFETIME_SECONDS + 60) * 1000).toISOString();
    expect(decodeCampaignCookie(encodeCampaignCookie({ ...visit, landedAt: old }), now)).toBeNull();
    expect(readCampaignVisit({ ...visit, source: "fb" }, now)).toBeNull();
  });
});

describe("feature flag", () => {
  it("is on only for exactly MVH_CAMPAIGN_ATTRIBUTION=enabled", () => {
    expect(isCampaignAttributionEnabled({})).toBe(false);
    expect(isCampaignAttributionEnabled({ MVH_CAMPAIGN_ATTRIBUTION: "true" })).toBe(false);
    expect(isCampaignAttributionEnabled({ MVH_CAMPAIGN_ATTRIBUTION: "Enabled" })).toBe(false);
    expect(isCampaignAttributionEnabled({ MVH_CAMPAIGN_ATTRIBUTION: " enabled " })).toBe(true);
  });
});
