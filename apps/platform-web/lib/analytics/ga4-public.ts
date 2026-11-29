import { GOOGLE_TAG_INITIALIZATION } from "./google-tag";

export const GA4_PUBLIC_PAGES = {
  "/": "MathNexa",
  "/about": "About MathNexa",
  "/online-math-prep": "Online math preparation",
  "/math-games": "Math games",
  "/math-games/math-tug-of-war": "Math Tug of War",
  "/homework-pdfs": "Math homework PDFs",
  "/quiz-pdfs": "Math quiz PDFs",
  "/help": "MathNexa help"
} as const;

export type Ga4PublicSettings = Readonly<{ measurementId: string; debug: boolean }>;

/** Separate explicit release switch; neither mode activates in the other environment. */
export function ga4PublicSettings(source: Readonly<Record<string, string | undefined>> = process.env): Ga4PublicSettings | null {
  const measurementId = source.MVH_GA4_MEASUREMENT_ID?.trim() ?? "";
  const staging = source.MVH_GA4_PUBLIC === "staging" && source.VERCEL_ENV === "preview";
  const live = source.MVH_GA4_PUBLIC === "production-reviewed" && source.VERCEL_ENV === "production";
  if ((!staging && !live) || !/^G-[A-Z0-9]{6,20}$/.test(measurementId)) return null;
  return { measurementId, debug: staging };
}

export function ga4PublicPage(pathname: string) {
  if (!Object.hasOwn(GA4_PUBLIC_PAGES, pathname)) return null;
  return { page_location: `https://mathnexa.com${pathname}`, page_title: GA4_PUBLIC_PAGES[pathname as keyof typeof GA4_PUBLIC_PAGES], page_referrer: "" };
}

/** Retain only recognized search origins; never pass a referrer query/path. */
export function ga4PublicReferrer(referrer: string): string {
  try {
    const origin = new URL(referrer).origin;
    return ["https://www.google.com", "https://www.bing.com", "https://duckduckgo.com", "https://search.yahoo.com"].includes(origin) ? `${origin}/` : "";
  } catch { return ""; }
}

export function ga4PublicFrameUrl(pathname: string, referrer = ""): string | null {
  if (!ga4PublicPage(pathname)) return null;
  const query = new URLSearchParams({ page: pathname });
  const searchOrigin = ga4PublicReferrer(referrer);
  if (searchOrigin) query.set("ref", searchOrigin);
  return `/analytics/public-pageview?${query}`;
}

/**
 * A disposable same-origin HTTPS frame contains the GA runtime. Its document
 * never navigates to a protected URL and has no parent URL/referrer/title data.
 * Removing the frame also removes GA timers/listeners on protected navigation.
 * It has a separate dataLayer; the parent's existing Ads setup is untouched.
 */
export function ga4PublicDocument(pathname: string, settings: Ga4PublicSettings, referrer = ""): string | null {
  const publicPage = ga4PublicPage(pathname);
  if (!publicPage || !/^G-[A-Z0-9]{6,20}$/.test(settings.measurementId)) return null;
  const page = { ...publicPage, page_referrer: ga4PublicReferrer(referrer) };
  const debug = settings.debug ? { debug_mode: true } : {};
  const config = JSON.stringify({
    ...page, send_page_view: false, allow_google_signals: false,
    allow_ad_personalization_signals: false, cookie_domain: "none",
    cookie_path: "/", ...debug
  }).replaceAll("<", "\\u003c");
  const event = JSON.stringify({ ...page, send_to: settings.measurementId, ...debug });
  const initialization = GOOGLE_TAG_INITIALIZATION.replaceAll("dataLayer", "mathnexaPublicGa4")
    .replace("gtag('js', new Date());", `gtag('set',${config});\ngtag('js', new Date());`);
  return `<!doctype html><html><head><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>Public measurement</title><script>${initialization}\ngtag('config','${settings.measurementId}',Object.assign(${config},{update:true}));\ngtag('event','page_view',${event});</script><script async src="https://www.googletagmanager.com/gtag/js?id=${settings.measurementId}&l=mathnexaPublicGa4"></script></head><body></body></html>`;
}
