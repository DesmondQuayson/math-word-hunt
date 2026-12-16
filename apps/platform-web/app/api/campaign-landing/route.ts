import { cookies } from "next/headers";

import { isAdMeasurementAllowedForRequest } from "@/lib/analytics/ad-attribution";
import { AD_CHOICE_COOKIE } from "@/lib/analytics/ad-measurement";
import {
  campaignCookieOptions,
  campaignCookieValue,
  campaignDay,
  campaignVisit,
  countCampaignLanding
} from "@/lib/analytics/campaign-attribution";
import { isCampaignAttributionEnabled } from "@/lib/analytics/campaign-attribution-config";
import { decodeCampaignCookie } from "@/lib/analytics/campaign-cookie";
import { CAMPAIGN_COOKIE, readCampaignTouch, sameCampaign } from "@/lib/analytics/campaign-measurement";
import { isProductionPlatformMode } from "@/lib/environment/production-platform";
import { isSameOriginRequest } from "@/lib/http/same-origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MAX_BODY_BYTES = 1024;
const done = () => new Response(null, { status: 204, headers: NO_STORE });

/**
 * A visitor landed on a public page from one of MathNexa's own social posts
 * (components/analytics/campaign-capture.tsx). When the feature is on and their
 * consent allows measurement, keep the campaign in an HttpOnly first-party
 * cookie for sign-up to read, and add one to the post's aggregate daily
 * landing count (once per browser, post and day). The answer is always 204,
 * whatever was decided. No row about the visitor is written here.
 */
export async function POST(request: Request) {
  if (!isProductionPlatformMode() || !isCampaignAttributionEnabled()) {
    return Response.json({ error: "not-found" }, { status: 404, headers: NO_STORE });
  }
  if (!isSameOriginRequest(request)) return Response.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return done();
    body = JSON.parse(text);
  } catch {
    return done();
  }
  const touch = body && typeof body === "object" ? readCampaignTouch(body as Record<string, unknown>) : null;
  if (!touch) return done();
  const cookieStore = await cookies();
  if (!isAdMeasurementAllowedForRequest(request.headers, cookieStore.get(AD_CHOICE_COOKIE)?.value)) {
    if (cookieStore.get(CAMPAIGN_COOKIE)) cookieStore.set(CAMPAIGN_COOKIE, "", campaignCookieOptions(0));
    return done();
  }
  const now = new Date();
  const previous = decodeCampaignCookie(cookieStore.get(CAMPAIGN_COOKIE)?.value, now);
  // A reload or a second visit from the same post on the same day is one landing.
  if (previous && sameCampaign(previous, touch) && campaignDay(new Date(previous.landedAt)) === campaignDay(now)) return done();
  // Until an account holds a campaign, the most recent post is the one kept.
  cookieStore.set(CAMPAIGN_COOKIE, campaignCookieValue(campaignVisit(touch, now)), campaignCookieOptions());
  await countCampaignLanding(touch, now);
  return done();
}
