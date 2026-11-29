import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/analytics/public-pageview/route";
afterEach(() => vi.unstubAllEnvs());
const request = (query: string) => new Request(`https://staging.example/analytics/public-pageview?${query}`);
describe("GA4 frame document", () => {
  it("requires the actual apex origin when the reviewed live switch is present", async () => {
    vi.stubEnv("VERCEL_ENV", "production"); vi.stubEnv("MVH_GA4_PUBLIC", "production-reviewed"); vi.stubEnv("MVH_GA4_MEASUREMENT_ID", "G-TEST123456");
    expect(GET(request("page=%2Fhelp")).status).toBe(404);
    const response = GET(new Request("https://mathnexa.com/analytics/public-pageview?page=%2Fhelp"));
    expect(response.status).toBe(200);
    expect(await response.text()).not.toContain("debug_mode");
  });
  it("is concealed in production even with staging variables", () => {
    vi.stubEnv("VERCEL_ENV", "production"); vi.stubEnv("MVH_GA4_PUBLIC", "staging"); vi.stubEnv("MVH_GA4_MEASUREMENT_ID", "G-TEST123456");
    expect(GET(request("page=%2Fhelp")).status).toBe(404);
  });
  it("serves only sanitized public documents, never arbitrary paths/parameters", async () => {
    vi.stubEnv("VERCEL_ENV", "preview"); vi.stubEnv("MVH_GA4_PUBLIC", "staging"); vi.stubEnv("MVH_GA4_MEASUREMENT_ID", "G-TEST123456");
    for (const query of ["page=%2Faccount", "page=%2Fhelp&page=%2Faccount", "page=%2Fhelp&email=private", "page=%2Fhelp%3Ftoken%3Dsecret"]) expect(GET(request(query)).status).toBe(404);
    const response = GET(request("page=%2Fhelp&ref=https%3A%2F%2Fwww.google.com%2Fsearch%3Fq%3Dprivate"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
    const html = await response.text();
    expect(html).toContain('"page_location":"https://mathnexa.com/help"');
    expect(html).not.toContain("private");
  });
});
