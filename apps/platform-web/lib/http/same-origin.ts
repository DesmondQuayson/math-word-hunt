/**
 * Only the page itself may call a measurement route. Browsers send
 * Sec-Fetch-Site on every fetch; where it is missing, the Origin header must
 * name this host. A cross-site page therefore cannot plant or clear a
 * visitor's measurement cookies.
 */
export function isSameOriginRequest(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite !== null) return fetchSite === "same-origin";
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
