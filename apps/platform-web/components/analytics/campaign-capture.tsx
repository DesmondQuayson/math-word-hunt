"use client";

import { useEffect } from "react";

import { AD_CHOICE_COOKIE, AD_CHOICE_OPT_OUT } from "@/lib/analytics/ad-measurement";
import { readCampaignTouch } from "@/lib/analytics/campaign-measurement";

/**
 * When a visitor lands from one of MathNexa's own social posts (a known
 * utm_source and a valid utm_campaign), hands the campaign tags to the server,
 * which decides from their consent whether to keep and count them
 * (app/api/campaign-landing/route.ts). Rendered only when
 * MVH_CAMPAIGN_ATTRIBUTION=enabled; it runs once per document load, sends
 * nothing for any other visit, and renders nothing.
 */
export function CampaignCapture() {
  useEffect(() => {
    const touch = readCampaignTouch(new URLSearchParams(window.location.search));
    if (!touch) return;
    const privacySignal = (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
    const optedOut = document.cookie.split("; ").includes(`${AD_CHOICE_COOKIE}=${AD_CHOICE_OPT_OUT}`);
    // The server makes the same decision; not asking at all is simply kinder.
    if (privacySignal || optedOut) return;
    void fetch("/api/campaign-landing", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ utm_source: touch.source, utm_medium: touch.medium, utm_campaign: touch.campaign, utm_content: touch.content }),
      credentials: "same-origin",
      keepalive: true
    }).catch(() => undefined);
  }, []);
  return null;
}
