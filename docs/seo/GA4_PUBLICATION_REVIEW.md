# GA4 publication review — 2026-11-28 (America/Chicago)

**Released after owner approval.** PR #56 merged as `528d9eb` on November 28
at 19:32 CST. The approved candidate was promoted at approximately 19:39 CST.
See [production verification](GA4_PRODUCTION_VERIFICATION.md) for the current
deployment, receipt, exclusions, limitations and retained rollback target.
No GTM version, Ads destination, conversion, billing setting or scheduler changed.
The review and staging evidence below are retained as release history.

## Receipt and investigation evidence

The original `about:srcdoc` frame loaded Google's script but emitted no GA4
collector request in a controlled authorized browser. An HTTPS frame emitted
requests, exposing an additional default page_view with the frame's internal
address/title. A dedicated command queue alone did not remove it. Setting the
sanitized page defaults and `send_page_view:false` before initialization, plus
an update configuration, removed the unwanted default event. These are observed
candidate comparisons, not a claim about Google's undocumented internals.

Application candidate `c11fb7c`, protected deployment
`dpl_DSQLNzCLKA3mcDk7Pu214a21EVDn`, produced a single intended page_view in the
completed request log. On November 28 around 19:01 CST, the authorized MathNexa
Website DebugView displayed that page_view and its parameters:

- `page_location`: `https://mathnexa.com/homework-pdfs`
- `page_title`: `Math homework PDFs`
- `debug_mode` present; Google also displayed its automatic first_visit and
  session_start events. These are QA visits, not conversions or acquisition.

The synthetic query/fragment were absent. Google collector returned 204.
No raw request URLs, browser identifiers, cookies or private report exports are
included here. The live Google UI remains the private receipt evidence.

## Consent and excluded routes

The authorized browser naturally received the existing US regional defaults;
no consent grant was injected. Its public requests showed `G111`, with
personalization disabled. Using the existing **Turn off ad measurement** control
on staging changed subsequent public requests to `G100`, `pscdl=denied`, and
personalization remained disabled. The opt-out persisted on reload and on a
return from the protected access screen. Cookieless pings under denial are
expected under the existing advanced Consent Mode policy; denial does not mean
zero network traffic. No browser privacy setting was weakened.

All eight approved public paths emitted sanitized page_view requests under
persisted denial. Direct visits to sign-in, account, subscription, homework,
admin and checkout emitted neither the GA4 script nor a GA4 collector request;
existing prompts/concealment remained. An actual Help-to-Subscription link
navigation reached the access gate without a protected-page GA4 event; Back to
Help created a new denied-consent public event. Ads code/imports are untouched.

Live GPC-enabled and non-US geographical sessions were not spoofed. Existing
policy tests cover those branches; the live network checks establish naturally
granted US defaults and the site's persisted opt-out. Do not overstate this as
physical testing from every region/browser.

## Release controls prepared for approval

The release candidate adds a separate `production-reviewed` switch. It was
unset until the owner-approved release described above. Staging variables cannot enable production. A live client
and the frame endpoint additionally require `https://mathnexa.com`, so a
non-aliased production candidate cannot collect. Production omits `debug_mode`
entirely, rather than sending false. The staged Privacy addition explains the
eight pages, cookies, cookieless pings and existing opt-out control.

The affected suite passed 242 tests, plus typecheck and targeted lint. The
previous Ads/consent tests are retained; no conversion was submitted to test
them. Final application candidate `ee0126c` includes the publication gate and
Privacy copy. Its READY protected preview is
https://mathnexa-platform-staging-qav68w12p-bright-path-ed-tech.vercel.app/privacy#privacy-ga4
(`dpl_3mDdBKWF1RHrF6CGzxSVbgQxwoTG`, preview, no production alias). A final smoke
test returned 204 with the sanitized Homework location/title, G111 and npa=1;
DebugView showed the final candidate's received page_view around 19:17 CST, and
its opened page_location was the canonical Homework URL. The staged disclosure
renders, Privacy has no GA4 frame, and the parent Ads GTM script remains present.

## Exact publication method — only after owner approval

1. Require PR #56's normal checks and merge protections. Reconcile current main
   and ensure its application tree matches the final certified staging tree.
   Merge without bypassing checks. Do not publish or connect anything in GTM.
2. Identify the deployment currently serving the apex using the existing manual
   release preflight; retain its ID as `RELEASE_ROLLBACK_DEPLOYMENT`. Do not
   blindly reuse the older ID in a historical handoff. Set
   `RELEASE_CERTIFIED_RUNTIME` to the final certified application commit and
   `RELEASE_PURPOSE` to the reviewed GA4 release.
3. In **mathnexa-platform-production** only, configure the verified stream ID as
   `MVH_GA4_MEASUREMENT_ID` and `MVH_GA4_PUBLIC=production-reviewed` for Production
   builds/runtime. No credentials or other project settings change. These
   values require a fresh deployment; changing them does not modify the old
   deployment already serving traffic.
4. Use `scripts/run-nextjs-hotfix-production.mjs` stages `preflight`,
   `deploy-preview` (`--prod --skip-domain` inside the established pipeline),
   and `probe-preview`. Require the existing candidate probes, no GA4 runtime
   on the candidate hostname, and unchanged auth/payment/access boundaries.
5. Use the existing `promote` stage, then `probe-live` with the expected new
   deployment. Verify one controlled apex public event, sanitized parameters,
   opt-out and excluded routes. Preserve webhook, subscription/payment,
   access-code and paid-content checks. If any required gate fails, roll back.

## Rollback

Immediately use the pipeline's `rollback` stage to restore the retained
pre-release deployment, then verify apex identity and existing gates. Its
artifact/configuration predates GA4 activation. Remove `MVH_GA4_PUBLIC` from
future Production builds/runtime and redeploy only through normal review when
ready. Rollback does not delete Google data or alter Ads tags/conversions. No
GTM version rollback is needed because this release does not publish GTM.

## Limits and follow-up

Only public-page visits are measured. Paid funnels and verified payments still
need their separate authorized private sources. Unknown referrers and search
domains outside the four-origin allowlist lose attribution. Blockers, consent
denial and very short visits can leave gaps; the isolated runtime is removed
on excluded navigation, even if a public hit is still pending. These counts
cannot establish a ranking, AI citation or conversion effect.

Staging QA traffic already exists in the new stream. Begin a business baseline
with the first complete Chicago day after actual publication; record/exclude
the QA period and verify processing status. Read-only reporting OAuth and
private unattended report storage are still separate unfinished work. The
single public SEO cloud executor remains unchanged.

Sources: [Google DebugView and consent limitations](https://support.google.com/analytics/answer/7201382),
[consent mode](https://developers.google.com/tag-platform/security/guides/consent),
[manual pageviews](https://developers.google.com/analytics/devguides/collection/ga4/views).
