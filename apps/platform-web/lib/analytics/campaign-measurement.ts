/**
 * Social campaign attribution: the rules both the browser and the server use.
 *
 * MathNexa's own organic posts (the daily lesson reels on Facebook and
 * Instagram) link to public pages with campaign tags, for example
 *   /math-games/math-tug-of-war?utm_source=facebook&utm_medium=social
 *     &utm_campaign=daily_video_2026-12-19&utm_content=037-turnaround-multiplication
 * To count which post led to a landing, an account, a trial or a first payment,
 * the tags are kept in a first-party, HttpOnly cookie and, at sign-up or the
 * start of Checkout, with the account (lib/analytics/campaign-attribution.ts).
 * See docs/social-campaign-attribution.md.
 *
 * Only fixed vocabularies leave this module: a known social source class and
 * lowercase campaign words that cannot hold an email address, a name or a
 * token. Anything else is dropped, never repaired. The whole feature is off
 * unless the deployment sets MVH_CAMPAIGN_ATTRIBUTION=enabled, and it follows
 * the same consent rule as ad measurement (lib/analytics/ad-measurement.ts).
 *
 * Plain logic with no server or browser dependency, so the browser bundle can
 * import it. The cookie encoding is in campaign-cookie.ts.
 */
import { campaignSourceClass, type SourceClass } from "./attribution";

/** Social sources a campaign may name. Search, ads and referrals are classified elsewhere. */
export const CAMPAIGN_SOURCE_CLASSES = Object.freeze([
  "facebook", "instagram", "tiktok", "youtube", "pinterest", "reddit", "linkedin", "x"
] as const satisfies readonly SourceClass[]);
export type CampaignSourceClass = (typeof CAMPAIGN_SOURCE_CLASSES)[number];
const campaignSources = new Set<string>(CAMPAIGN_SOURCE_CLASSES);

/** The campaign a visitor landed with, HttpOnly, never readable by page scripts. */
export const CAMPAIGN_COOKIE = "mathnexa-campaign";
/** A post is credited for 30 days after the visit it brought. */
export const CAMPAIGN_LIFETIME_SECONDS = 30 * 24 * 60 * 60;

// Lowercase letters, digits, "_" and "-" only: no "@", ".", spaces or "%", so an
// email address, a name with spaces or an encoded value cannot get through.
const CAMPAIGN_WORD = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const MEDIUM_WORD = /^[a-z0-9][a-z0-9_-]{0,31}$/;

export type CampaignTouch = Readonly<{
  source: CampaignSourceClass;
  medium: string | null;
  campaign: string;
  content: string | null;
}>;
export type CampaignVisit = CampaignTouch & Readonly<{ landedAt: string }>;

export function isCampaignSourceClass(value: unknown): value is CampaignSourceClass {
  return typeof value === "string" && campaignSources.has(value);
}

function word(value: unknown, pattern: RegExp): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().toLowerCase();
  return pattern.test(cleaned) ? cleaned : null;
}

/**
 * The campaign in a landing URL's query string (or a posted body), or null.
 * A campaign needs a known social utm_source and a valid utm_campaign; an
 * invalid utm_medium or utm_content is left out rather than rejecting the visit.
 */
export function readCampaignTouch(source: Readonly<Record<string, unknown>> | URLSearchParams): CampaignTouch | null {
  const get = (name: string): unknown => source instanceof URLSearchParams ? source.get(name) : source[name];
  const rawSource = get("utm_source");
  const sourceClass = typeof rawSource === "string" ? campaignSourceClass(rawSource) : null;
  if (!sourceClass || !isCampaignSourceClass(sourceClass)) return null;
  const campaign = word(get("utm_campaign"), CAMPAIGN_WORD);
  if (!campaign) return null;
  return Object.freeze({
    source: sourceClass,
    medium: word(get("utm_medium"), MEDIUM_WORD),
    campaign,
    content: word(get("utm_content"), CAMPAIGN_WORD)
  });
}

/** Re-validates a stored visit; anything malformed, from the future or too old is absent. */
export function readCampaignVisit(value: unknown, now: Date = new Date()): CampaignVisit | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const touch = readCampaignTouch({ utm_source: record.source, utm_medium: record.medium, utm_campaign: record.campaign, utm_content: record.content });
  if (!touch || touch.source !== record.source) return null;
  const landed = typeof record.landedAt === "string" ? Date.parse(record.landedAt) : Number.NaN;
  if (!Number.isFinite(landed)) return null;
  const age = now.getTime() - landed;
  if (age < -5 * 60 * 1000 || age > CAMPAIGN_LIFETIME_SECONDS * 1000) return null;
  return Object.freeze({ ...touch, landedAt: new Date(landed).toISOString() });
}

/** Two touches are the same post when every tag matches. */
export function sameCampaign(a: CampaignTouch, b: CampaignTouch): boolean {
  return a.source === b.source && a.medium === b.medium && a.campaign === b.campaign && a.content === b.content;
}
