import { readCampaignVisit, type CampaignVisit } from "./campaign-measurement";

/**
 * The value of the HttpOnly campaign cookie: the campaign tags and when the
 * visitor landed with them. Server code only (it uses Buffer).
 */
export function encodeCampaignCookie(visit: CampaignVisit): string {
  const compact = { s: visit.source, m: visit.medium, c: visit.campaign, n: visit.content, t: visit.landedAt };
  return Buffer.from(JSON.stringify(compact), "utf8").toString("base64url");
}

/** Reads the cookie back. Anything malformed, from the future or older than 30 days is absent. */
export function decodeCampaignCookie(value: string | null | undefined, now: Date = new Date()): CampaignVisit | null {
  if (!value || value.length > 1024) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const record = parsed as Record<string, unknown>;
  return readCampaignVisit({ source: record.s, medium: record.m, campaign: record.c, content: record.n, landedAt: record.t }, now);
}
