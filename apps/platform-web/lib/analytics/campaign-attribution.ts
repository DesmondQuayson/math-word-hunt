import "server-only";

import { cookies, headers } from "next/headers";

import { getAppBaseUrl } from "@/lib/auth/safe-redirect";
import { createServiceSupabaseClient } from "@/lib/supabase/service";

import { isAdMeasurementAllowedForRequest } from "./ad-attribution";
import { AD_CHOICE_COOKIE } from "./ad-measurement";
import { isCampaignAttributionEnabled } from "./campaign-attribution-config";
import { decodeCampaignCookie, encodeCampaignCookie } from "./campaign-cookie";
import { CAMPAIGN_COOKIE, CAMPAIGN_LIFETIME_SECONDS, type CampaignTouch, type CampaignVisit } from "./campaign-measurement";

const centralDayFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" });

/** The calendar day in US Central time (the time zone the admin funnel and the daily posts use). */
export function campaignDay(instant: Date): string {
  return centralDayFormatter.format(instant);
}

export function campaignCookieOptions(maxAge = CAMPAIGN_LIFETIME_SECONDS) {
  return {
    httpOnly: true,
    secure: getAppBaseUrl().startsWith("https://"),
    sameSite: "lax" as const,
    path: "/",
    maxAge
  };
}

export function campaignVisit(touch: CampaignTouch, now: Date = new Date()): CampaignVisit {
  return Object.freeze({ ...touch, landedAt: now.toISOString() });
}

export function campaignCookieValue(visit: CampaignVisit): string {
  return encodeCampaignCookie(visit);
}

/**
 * One more landing for a post, in the aggregate daily count. No row about the
 * visitor is written. Never throws; a failure only loses the count.
 */
export async function countCampaignLanding(touch: CampaignTouch, now: Date = new Date()): Promise<void> {
  try {
    const client = createServiceSupabaseClient();
    if (!client) return;
    await client.rpc("count_campaign_landing", {
      p_day: campaignDay(now),
      p_source: touch.source,
      p_campaign: touch.campaign,
      p_content: touch.content ?? ""
    });
  } catch {
    // Counting is best effort.
  }
}

/**
 * Keeps the campaign this browser arrived with against the account, so the
 * account's later conversions (email confirmed, trial started, first payment,
 * all already in ads_conversion_events) can be counted for the post.
 *
 * Called from sign-up and from the start of Checkout, next to the Google Ads
 * click. The first campaign stored for an account wins. It must never change
 * the outcome of either flow: every failure is swallowed, and nothing is
 * stored when the feature is off or the visitor's consent says no.
 */
export async function rememberCampaignForAccount(
  userId: string | null | undefined,
  capturePoint: "sign-up" | "checkout"
): Promise<void> {
  try {
    if (!userId || !isCampaignAttributionEnabled()) return;
    const cookieStore = await cookies();
    const visit = decodeCampaignCookie(cookieStore.get(CAMPAIGN_COOKIE)?.value);
    if (!visit) return;
    if (!isAdMeasurementAllowedForRequest(await headers(), cookieStore.get(AD_CHOICE_COOKIE)?.value)) {
      cookieStore.set(CAMPAIGN_COOKIE, "", campaignCookieOptions(0));
      return;
    }
    const client = createServiceSupabaseClient();
    if (!client) return;
    const { data, error } = await client.rpc("store_campaign_attribution", {
      p_user_id: userId,
      p_source: visit.source,
      p_medium: visit.medium,
      p_campaign: visit.campaign,
      p_content: visit.content,
      p_landed_at: visit.landedAt,
      p_capture_point: capturePoint
    });
    // The account now holds its campaign (this one or an earlier one); a
    // shared computer must not carry it on to the next person's account.
    if (!error && (data === "stored" || data === "exists")) {
      cookieStore.set(CAMPAIGN_COOKIE, "", campaignCookieOptions(0));
    }
  } catch {
    // Measurement never affects sign-up or Checkout.
  }
}

/** The visitor turned measurement off: forget the campaign held for their account. */
export async function forgetCampaignForAccount(userId: string): Promise<void> {
  try {
    if (!isCampaignAttributionEnabled()) return;
    const client = createServiceSupabaseClient();
    if (!client) return;
    await client.rpc("erase_campaign_attribution", { p_user_id: userId });
  } catch {
    // The browser copy is cleared regardless.
  }
}
