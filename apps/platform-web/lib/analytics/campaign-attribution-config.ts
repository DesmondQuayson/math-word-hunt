/**
 * Social campaign attribution is off unless the server environment says exactly
 * MVH_CAMPAIGN_ATTRIBUTION=enabled. With it unset nothing is captured, stored,
 * counted or reported, the capture script is not rendered, and the Privacy page
 * does not describe it. Turning it on is the owner's decision
 * (docs/social-campaign-attribution.md, "Owner checklist").
 */
export function isCampaignAttributionEnabled(source: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return source.MVH_CAMPAIGN_ATTRIBUTION?.trim() === "enabled";
}
