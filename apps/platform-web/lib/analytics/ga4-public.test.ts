import { describe, expect, it } from "vitest";
import { GA4_PUBLIC_PAGES, ga4PublicDocument, ga4PublicPage, ga4PublicReferrer, ga4PublicSettings } from "./ga4-public";

const settings = { measurementId: "G-TEST123456", debug: true };
describe("staging public GA4 boundary", () => {
  it("requires a separate reviewed production switch and omits debug fields", () => {
    const live = ga4PublicSettings({ VERCEL_ENV: "production", MVH_GA4_PUBLIC: "production-reviewed", MVH_GA4_MEASUREMENT_ID: settings.measurementId });
    expect(live).toEqual({ ...settings, debug: false });
    expect(ga4PublicDocument("/help", live!)!).not.toContain("debug_mode");
    expect(ga4PublicSettings({ VERCEL_ENV: "preview", MVH_GA4_PUBLIC: "production-reviewed", MVH_GA4_MEASUREMENT_ID: settings.measurementId })).toBeNull();
  });
  it("keeps a recognized search origin and drops all paths, queries, fragments and other referrers", () => {
    expect(ga4PublicReferrer("https://www.google.com/search?q=private#code")).toBe("https://www.google.com/");
    for (const source of ["https://mathnexa.com/auth?token=secret", "https://private.example/customer", "https://www.google.com.evil.test/?q=secret", "invalid"]) expect(ga4PublicReferrer(source)).toBe("");
  });
  it("requires the staging switch, preview environment and a valid ID", () => {
    expect(ga4PublicSettings({})).toBeNull();
    for (const VERCEL_ENV of ["production", "development", ""]) {
      expect(ga4PublicSettings({ VERCEL_ENV, MVH_GA4_PUBLIC: "staging", MVH_GA4_MEASUREMENT_ID: settings.measurementId })).toBeNull();
    }
    expect(ga4PublicSettings({ VERCEL_ENV: "preview", MVH_GA4_PUBLIC: "staging", MVH_GA4_MEASUREMENT_ID: settings.measurementId })).toEqual(settings);
    expect(ga4PublicSettings({ VERCEL_ENV: "preview", MVH_GA4_PUBLIC: "staging", MVH_GA4_MEASUREMENT_ID: "G-</script>" })).toBeNull();
  });
  it.each(Object.keys(GA4_PUBLIC_PAGES))("prepares one sanitized view for %s", (path) => {
    const doc = ga4PublicDocument(path, settings)!;
    expect(doc.match(/gtag\('event','page_view'/g)).toHaveLength(1);
    expect(doc).toContain('"send_page_view":false');
    expect(doc).toContain('"page_referrer":""');
    expect(doc).toContain('"allow_google_signals":false');
    expect(doc).toContain('"allow_ad_personalization_signals":false');
    expect(doc).toContain('name="referrer" content="no-referrer"');
    expect(doc).not.toContain("AW-");
    expect(doc).toContain("window.mathnexaPublicGa4");
    expect(doc).toContain("&l=mathnexaPublicGa4");
    expect(doc).not.toContain("window.dataLayer");
    expect(doc.indexOf("gtag('set',{")).toBeLessThan(doc.indexOf("gtag('js'"));
    expect(doc).toContain("{update:true}");
    expect(ga4PublicPage(path)?.page_location).toBe(`https://mathnexa.com${path}`);
  });
  it.each(["/sign-in", "/account", "/subscription", "/admin", "/join", "/games/one/play", "/teacher", "/homework-pdfs/download", "/?email=private", "/help#secret", "https://showme.mathnexa.com/", "/%61bout", "/about/"])("does not create a runtime for %s", (path) => {
    expect(ga4PublicDocument(path, settings)).toBeNull();
  });
});
