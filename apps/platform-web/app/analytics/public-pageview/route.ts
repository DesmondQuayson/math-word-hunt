import { ga4PublicDocument, ga4PublicSettings } from "@/lib/analytics/ga4-public";

export const dynamic = "force-dynamic";

/** Public measurement document only; never authenticates, accepts events or reads customer data. */
export function GET(request: Request) {
  const settings = ga4PublicSettings();
  const query = new URL(request.url).searchParams;
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer" };
  if (!settings || (!settings.debug && new URL(request.url).origin !== "https://mathnexa.com") || query.getAll("page").length !== 1 || query.getAll("ref").length > 1 || [...query.keys()].some((key) => !["page", "ref"].includes(key))) return new Response(null, { status: 404, headers });
  const html = ga4PublicDocument(query.get("page")!, settings, query.get("ref") ?? "");
  return html ? new Response(html, { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } }) : new Response(null, { status: 404, headers });
}
