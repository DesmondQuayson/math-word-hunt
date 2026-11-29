import { ga4PublicSettings } from "@/lib/analytics/ga4-public";
import { AdMeasurementChoice } from "./ad-measurement-choice";

export function Ga4PrivacyNotice({ includeChoice = false }: Readonly<{ includeChoice?: boolean }>) {
  if (!ga4PublicSettings()) return null;
  return <section aria-labelledby="privacy-ga4"><h2 id="privacy-ga4">Public-page visit measurement</h2>
    <p>Google Analytics measures visits to eight public MathNexa pages: Home, About, Online Math Prep, Math Games, Math Tug of War, Homework PDFs, Quiz PDFs and Help. It receives the public page address and title, device and browser information, and a recognized search engine&apos;s origin when available. Query strings, email addresses, access codes, account identifiers and payment details are not included. Sign-in, account, payment, paid-resource and game-play pages are excluded from this Analytics measurement.</p>
    <p>Analytics storage follows the same United States regional setting, Global Privacy Control signal and Privacy-page measurement choice described for advertising above. The &ldquo;Turn off ad measurement&rdquo; control also denies Analytics storage. Where storage is allowed, Analytics uses cookies on this host; where denied, Google may receive cookieless measurement pings. Advertising personalization is disabled for this Analytics stream. These visit counts are not linked to a MathNexa account or used as proof of payment.</p>
    {includeChoice ? <AdMeasurementChoice /> : null}
  </section>;
}
