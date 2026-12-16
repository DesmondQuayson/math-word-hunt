import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AdClickCapture } from "@/components/analytics/ad-click-capture";
import { CampaignCapture } from "@/components/analytics/campaign-capture";
import { GoogleTag } from "@/components/analytics/google-tag";
import { Ga4PublicAnalytics } from "@/components/analytics/ga4-public-analytics";
import { SiteAnalytics } from "@/components/analytics/site-analytics";
import { AppShell } from "@/components/layout/app-shell";
import { isGoogleTagEnabled } from "@/lib/analytics/google-tag";
import { ga4PublicSettings } from "@/lib/analytics/ga4-public";
import { isCampaignAttributionEnabled } from "@/lib/analytics/campaign-attribution-config";
import { isWebAnalyticsEnabled } from "@/lib/analytics/web-analytics-config";
import { isProductionPlatformMode } from "@/lib/environment/production-platform";
import { isProductionPublicMode } from "@/lib/environment/production-public";
import { PLATFORM_HOMEPAGE_DESCRIPTION } from "@/lib/seo/platform-positioning";
import { PLATFORM_OPEN_GRAPH } from "@/lib/seo/public-pages";

import "./globals.css";

const publicProduction = isProductionPublicMode();
const productionPlatform = isProductionPlatformMode();
const mathNexa = publicProduction || productionPlatform;
const googleTag = isGoogleTagEnabled(mathNexa);
const ga4Settings = mathNexa ? ga4PublicSettings() : null;
// Off unless the deployment sets MVH_WEB_ANALYTICS=enabled (after Web Analytics is enabled for the Vercel project).
const webAnalytics = productionPlatform && isWebAnalyticsEnabled();
// Off unless the deployment sets MVH_CAMPAIGN_ATTRIBUTION=enabled (docs/social-campaign-attribution.md).
const campaignAttribution = productionPlatform && isCampaignAttributionEnabled();

export const metadata: Metadata = {
  // Without metadataBase + a canonical, Google may elect a *.vercel.app or www
  // variant as the canonical host — the reported "Google result opens the
  // wrong/stale MathNexa" failure. "./" resolves per route.
  metadataBase: mathNexa ? new URL("https://mathnexa.com") : undefined,
  alternates: mathNexa ? { canonical: "./" } : undefined,
  title: {
    default: mathNexa ? "MathNexa" : "Math Vocabulary Hunt",
    template: mathNexa ? "%s · MathNexa" : "%s · Math Vocabulary Hunt"
  },
  description: productionPlatform
    ? PLATFORM_HOMEPAGE_DESCRIPTION
    : "A teacher-led classroom game for building fluency with the language of mathematics.",
  // Every MathNexa page shares the 1200x630 link-preview card
  // (SOCIAL_PREVIEW_IMAGE), so the card uses the large image layout.
  openGraph: mathNexa ? PLATFORM_OPEN_GRAPH : undefined,
  twitter: mathNexa ? { card: "summary_large_image" } : undefined,
  robots: publicProduction || productionPlatform
    ? { index: true, follow: true }
    : { index: false, follow: false, noarchive: true, nocache: true }
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <head>{googleTag ? <GoogleTag /> : null}</head>
      <body>
        {/* Accounts exist only on the platform, so only there is an ad click kept. */}
        {productionPlatform ? <AdClickCapture /> : null}
        {campaignAttribution ? <CampaignCapture /> : null}
        <AppShell>{children}</AppShell>
        {ga4Settings ? <Ga4PublicAnalytics live={!ga4Settings.debug} /> : null}
        {webAnalytics ? <SiteAnalytics /> : null}
      </body>
    </html>
  );
}
