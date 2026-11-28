# GA4 discovery and proposed first setup — 2026-11-28

**Completed setup checkpoint:** owner created the approved first web stream.
Authorized UI verifies account/property/stream, main-site URL, Chicago reporting
time and USD. Enhanced measurement is off. Do not create a duplicate. Draft PR
#56 and GA4_TRACKING_REVIEW.md contain the prepared staging-only implementation
and explicit remaining receipt/consent validation. Production publication is
still unapproved and disabled.

**Owner approval received:** create the proposed standard account/property/stream
after a final same-account duplicate check; Chicago reporting time and USD are
approved. The refreshed same-identity UI still showed onboarding. Names,
timezone and currency are entered; required business details and owner terms
acceptance are pending. No property/stream has yet been created. The owner also
approved a dedicated MathNexa SEO Cloud project, which has now been created.
Tracking publication remains subject to tested staging review. Approval requests
later in this historical proposal are satisfied for setup only.

## Discovery result

GA4's existence remains **unverified**, not disproved. Under the currently
authorized owner Google identity, Analytics
shows “Start measuring”; Google Ads Data Manager has no linked GA4 property, and
its GA4 linking panel lists no unlinked property managed by this identity. This
does not search every possible Google account.

The live Google Tag Manager container `GTM-53VDQ6ZL` is accessible through the
Ads Data Manager's direct container link. Its workspace has zero pending changes
and exactly one tag: `Google Ads AW-18462869878`, firing at Initialization on
All Pages. Destinations lists only that Ads destination. No GA4 tag or `G-...`
measurement ID was found in the published container, live page DOM, application
source, or relevant source history. The website root layout currently loads the
container on MathNexa production and preview pages. Neither this evidence nor
the Ads link search proves that an older property does not exist elsewhere.

The current Cloud account lists only Default Gemini Project and ShowMe Math Lab;
neither establishes a MathNexa GA4 property. No account, property, stream,
measurement ID, GA4 traffic, key event or conversion has been verified. No
Analytics account, property, stream, tag or destination was created or changed.

## Reviewable first setup if the owner confirms there is no existing property

| Setting | Proposed value / decision |
| --- | --- |
| Owning Google identity | The currently authorized owner identity named in the private conversation; do not publish its email in this repository |
| Analytics account | `MathNexa` (new only after one final account/property selector check under this identity) |
| GA4 property | `MathNexa Website` |
| Reporting timezone | `America/Chicago`, so property dates follow Chicago daylight saving time |
| Currency | USD, matching the current USD storefront; verify with the owner before creation |
| Initial web stream | `MathNexa Main Website`, `https://mathnexa.com` |
| Initial coverage | Public main-host marketing/resource pages only: `/`, `/about`, `/online-math-prep`, `/math-games`, `/math-games/math-tug-of-war`, `/homework-pdfs`, `/quiz-pdfs`, `/help` |
| Initial exclusions | `showme.mathnexa.com`, previews, sign-in, account, teacher/student, checkout, admin, access-code, paid content and game documents; cross-domain journey and conversions need separate review |
| Data retention, sharing, enhanced measurement | Inspect Google defaults and choose deliberately before launch. Disable automatic enhanced measurement and automatic page-view collection until URL, consent and data minimization checks pass; do not accept defaults silently |

Creating the account/property/stream alone would not prove website collection or
backfill past traffic. Google's first-account flow may present terms and data
processing acceptance; the owner must complete those actions personally.

## Proposed tracking change, separate from property creation

1. Preserve `GTM-53VDQ6ZL`, its Ads destination, existing server-side Ads
   conversions and current `ad_personalization` denial. Add a **separate** GA4
   Google tag only after its new measurement ID exists; do not replace or relabel
   the Ads tag, alter paid conversion actions, or auto-link GA4 to Ads.
2. Use an explicit public-page allowlist and sanitized `page_location`/`page_path`
   with no query string or fragment. Exclude authentication, payment, account,
   access-code and paid routes. A generic GTM “All Pages” trigger would reach
   sensitive routes because the container is in the root layout. Avoid sending
   emails, codes, click IDs, transaction IDs or customer attributes to GA4.
3. Keep the current consent defaults and opt-out/GPC behavior. The source sets
   `analytics_storage` denied globally and grants it in the configured US
   measurement region unless the user opted out. Before adding GA4, test denied,
   granted, opt-out and GPC paths and inspect whether consent-mode pings carry
   acceptable data. Record any privacy review and consent-copy decision.
4. Stage and inspect actual network hits and DebugView on the allowlisted pages
   at desktop/mobile widths; verify no GA4 hit on excluded routes, no preview
   pollution, correct hostname, sanitized URLs and no duplicate page views on
   client navigation. Check Ads conversions and paid-content gates again.
5. Publish the GTM version and any application trigger only through existing
   production review and deployment checks. Record the publication date and
   measurement ID privately. Start a forward-looking GA4 baseline only after
   verified collection; mark all earlier GA4 traffic and conversions unavailable.

This is a proposal, **not** an approved setup or published tracking change.
No paid connector or paid AI execution is needed. The single public SEO monitor
remains the only recurring executor and does not ingest GA4 data.

## Required owner decision

Approve creation of the proposed GA4 account, property and web stream under
the owner identity named in the private conversation **only after** the final same-identity selector
check finds none. Confirm USD and the proposed public-page-only initial scope.
Any Google terms acceptance stays with the owner. GTM/application tracking
publication needs a separate review of the staged implementation and its
consent/access-gate tests. No new sign-in request is justified by this limited
discovery.

Related: [direct Google access](GOOGLE_ACCESS.md), [coverage](COVERAGE.md),
[workflow](WORKFLOW.md), [handoff](CLAUDE_HANDOFF.md).
