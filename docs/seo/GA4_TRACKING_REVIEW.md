# GA4 staging review — 2026-11-28

**Superseded checkpoint:** see [GA4_PUBLICATION_REVIEW](GA4_PUBLICATION_REVIEW.md)
for the completed collector/DebugView investigation, HTTPS-frame correction,
consent/excluded-route results and exact approval-gated rollout/rollback.
The earlier srcdoc candidate and unverified-receipt notes below are historical.

Draft [PR #56](https://github.com/DesmondQuayson/math-word-hunt/pull/56), branch
`codex/seo-google-setup`; application candidate `0a35143`.

## Verified Google configuration

Authorized Analytics UI verifies MathNexa account, MathNexa Website property,
Chicago reporting time, USD, and MathNexa Main Website stream with URL
`https://mathnexa.com`. Enhanced measurement is off and no connected site tags
were listed. Before testing, collection was inactive. Numeric identifiers stay
in the private conversation/deployment configuration. These initial empty
reports establish no historical traffic or conversion baseline.

## Prepared implementation

Only `MVH_GA4_PUBLIC=staging`, `VERCEL_ENV=preview` and a valid
`MVH_GA4_MEASUREMENT_ID` together enable the feature. Production cannot enable
it with these variables. The measurement ID is deployment-scoped, not embedded
in source. The normal PR preview has no GA4 switch. The explicit review preview
is separate and protected:

https://mathnexa-platform-staging-3lcdgc9sj-bright-path-ed-tech.vercel.app/homework-pdfs

Eight exact paths: `/`, `/about`, `/online-math-prep`, `/math-games`,
`/math-games/math-tug-of-war`, `/homework-pdfs`, `/quiz-pdfs`, `/help`.
All other routes produce no measurement frame. A disposable hidden frame
contains each page's GA runtime; navigating to a protected route removes it.
This prevents a persistent root-layout GA runtime from following private SPA
navigation. The frame has its own dataLayer; existing parent Ads code is intact.

Payload: fixed public canonical URL and title, no query/fragment, no user,
email, transaction or access-code field. Referrers are restricted to four known
search origins (Google US, Bing, DuckDuckGo, Yahoo), with all paths/queries
removed; all other referrers are blank. This loses other referral/country-search
attribution and must be recorded as incomplete attribution. Cookies are host
only. Google signals and advertising personalization are disabled for this
stream. The iframe uses the existing consent initialization, including regional
defaults, opt-out and GPC, without editing Ads behavior. Debug mode identifies
staging QA traffic; do not interpret it as business acquisition.

Automatic page views are disabled in configuration; one explicit page_view is
queued per frame. Enhanced measurement must remain off. No conversion event,
Ads link, audience export or Measurement Protocol secret was created.

## Validation and publication gate

- 24 new route/configuration/component tests passed, including direct excluded
  paths and removal of the frame across public-to-protected navigation.
- 221 existing Ads/consent/security tests passed. Revised typecheck and targeted
  lint passed.
- Normal PR Vercel checks passed. Explicit review preview deployment
  `dpl_HGvLS1Hjn6Z9Wcs4CzCVkHEpdvJ7` is READY, target preview, protected by
  Vercel authentication. It has no production URL/alias.
- Real browser direct visits to all eight pages each rendered one GA4 frame;
  a synthetic query and fragment were absent from the frame payload. Existing
  GTM Ads script remained present. Navigation from Help to Subscription removed
  the frame. Direct sign-in/account/subscription/homework/admin/checkout checks
  showed no GA4 frame and retained anonymous access prompts/concealment.
- Mobile 375px and desktop 1280px DOM overflow checks passed; mobile screenshot
  showed no visible measurement UI or layout issue. The Vercel Web Analytics
  script reports an existing preview configuration warning; no service was
  enabled to resolve it.
- Actual Google network payloads, consent variants and end-to-end receipt remain
  unverified. GA4 DebugView showed no test device at this checkpoint. DOM/frame
  checks do not prove network exclusion or Google receipt. Do not treat browser
  test visits as acquisition measurements.

Do not publish GTM, enable production, merge as a production release, or claim
collection is validated until the outstanding browser/network checks pass.
The iframe can emit a final engagement event for the previous public page on
teardown; inspect it for sanitized prior-page data and distinguish it from a
protected-page view. Verify no subsequent runtime remains on protected pages.
Keep test evidence/private Google reports outside the public repository.

Rollback before publication: remove only the deployment-scoped GA4 variables
or return to the previous reviewed staging deployment. The production site and
single SEO scheduler have no change from this draft.

Sources: [manual pageviews](https://developers.google.com/analytics/devguides/collection/ga4/views),
[configuration fields](https://developers.google.com/analytics/devguides/collection/ga4/reference/config).
