# MathNexa SEO / AEO / GEO / backlinks handoff

Checkpoint: **2026-11-28** (America/Chicago reporting zone).
The owner wants the original full scope and cloud execution while their devices
are off. [Coverage](COVERAGE.md) records each original requirement. Read this
file and [WORKFLOW](WORKFLOW.md) before changing the executor. Reconcile live
state; this document does not transfer ownership to another assistant.

## Current branches and execution

### Approved Google setup in progress

Latest: owner completed stream creation. Authorized UI verifies MathNexa account,
MathNexa Website property, and MathNexa Main Website web stream for
`https://mathnexa.com`. Numeric IDs/measurement ID are retained in the private
conversation, not here. Enhanced measurement is off, connected site tags count
is zero, and UI says collection is inactive. These are configuration observations;
the initial zeros are not a historical traffic baseline. No Google tag was
connected/published by the owner. `codex/seo-google-setup` now prepares a
preview-only disposable-frame implementation in draft PR #56; production remains
disabled even if its staging variables are accidentally copied there.
[GA4_TRACKING_REVIEW](GA4_TRACKING_REVIEW.md) records the READY protected review
deployment, 24 new/221 existing passing tests, typecheck/lint, all eight direct
page checks, query redaction, protected-route frame teardown and mobile/desktop
overflow checks. Application candidate is `0a35143`. Actual Google network
payloads/consent variants/receipt remain unverified: DebugView has no test device.
Do not request publication yet. No GTM destination was published or modified.

The owner approved the proposed first GA4 account/property/stream under the
identity in the private conversation, Chicago reporting time, USD and eight
public pages. A final same-identity Analytics reload still showed onboarding;
the approved account/property names, timezone and currency are entered, but
creation has not completed. Google requires business category/employee count;
leave unknown business facts and terms acceptance to the owner.

The owner explicitly chose a **dedicated MathNexa SEO Cloud project**; it was
created and selected successfully. No new billing attachment or paid service
was added and ShowMe Math Lab was not changed. The new project's Search Console
API still shows Enable with Google API terms; leave terms acceptance to the
owner. OAuth client/consent and token storage remain unconfigured. This
supersedes the project-choice/GA4-creation approval dependencies below. Do not
ask for those approvals again. Branch `codex/seo-google-setup` starts at main
`91e596d`; next continue from the prepared Analytics/Cloud handoff tabs.

Tracking is still a proposal with no live GA4 destination. Implementation must
validate all eight direct visits and public-to-protected navigation, sanitized
URLs/referrers, denied consent/GPC/opt-out, preview exclusion, duplicate page
views, Ads preservation and paid gates before publication review. A pure route
test alone is not proof of actual network exclusion.

For unattended reporting, obtain offline consent and verify refresh after access
token expiry, private storage ACLs and a real hosted run with private persisted
output. External OAuth apps in Testing can receive seven-day refresh tokens for
these scopes; do not call that durable weekly access. See GOOGLE_ACCESS.md.

| Item | Verified state |
| --- | --- |
| Public repository | `DesmondQuayson/math-word-hunt` |
| Monitoring [PR #48](https://github.com/DesmondQuayson/math-word-hunt/pull/48) | Merged 2026-11-28 07:37 UTC after its Vercel and public checks passed; main merge commit `4d8cbe1ec23ce55ccc561f012a8cf46bdb994ce0` |
| Full-scope [PR #49](https://github.com/DesmondQuayson/math-word-hunt/pull/49) | Merged to `main` at `765047ff34c623bb1adc69409fabaa74bed6a0b4` after passing Vercel and Preview Comments checks. Its final branch head `4ac4cbb` included current main; the merged tree exactly matched that staging candidate. Only application diff against previous main was public `/homework-pdfs` copy. **Released and live-verified** |
| Google access [PR #52](https://github.com/DesmondQuayson/math-word-hunt/pull/52) | `codex/seo-google-access` merged to `main` at `d26414f9403b6d3089d512b7285d2abef3d885db` after both Vercel checks passed. It documents the verified access gap and main-host 28/28 and 7/7 GSC UI comparisons without publishing counts. It adds private GSC-only discovery/baseline modes; seven targeted tests passed. No live Google API request, production website change or new scheduler |
| Handoff [PR #53](https://github.com/DesmondQuayson/math-word-hunt/pull/53) | Merged to `main` at `53b3370b8fadeb400d73ad627c61e2ceb09fbda6` |
| GA4 discovery [PR #54](https://github.com/DesmondQuayson/math-word-hunt/pull/54) | Documentation-only proposal and access correction merged to `main` at `d78efaf06407a201e3c8fa7436177902dd0accbc` after Vercel and Preview Comments passed. No Analytics or GTM state, production site, API credentials or scheduler changed. Root worktree's unrelated authentication and owner-review edits remain untouched |
| One recurring SEO workflow | GitHub workflow ID `432326706`, `.github/workflows/mathnexa-seo.yml`, API state `active`, now present on default `main`. Monday **07:00 America/Chicago** using timezone-aware cron (13:00 UTC winter, 12:00 UTC summer). No second SEO scheduler or paid AI execution |
| Hosted main runs | [Manual run 46122127317](https://github.com/DesmondQuayson/math-word-hunt/actions/runs/46122127317) first proved hosted audit and remote publish after PR #48. [Manual run 46155642949](https://github.com/DesmondQuayson/math-word-hunt/actions/runs/46155642949) passed from `main` `0ea7d585e4c516a22b8ad090a78dfef77eacdf84` after PR #50 and verified the release-state report |
| Remote persistence | `seo-reports` latest report commit `20db88bde5b59d2e8337f68398f88e7b4c05d6b7`; [latest.json](https://github.com/DesmondQuayson/math-word-hunt/blob/seo-reports/reports/latest.json) records run 46155642949, `released-verified` for the manual homework proposal, `public-page-responded`, and unchanged proposal budget 3/3. Search and business effects remain unmeasured |
| First scheduled event | **Not yet observed.** Next nominal Monday is 2026-11-30 07:00 CST. A successful manual run establishes hosted execution and remote saving, not scheduled-event delivery |

The GitHub job runs deterministic Node checks while owner devices are off. It
does not run Codex or Claude, edit the site, collect private analytics, observe
AI consumer answers, or send outreach. Schedule events can be delayed or missed;
check the actual event and report after the first Monday. The job has scoped
`contents:write` permission and code restricts report writes to `seo-reports`;
the token itself remains repository-scoped. Report publication uses a previous-
parent check and no force push. No production Vercel project is Git connected;
PR #48's merge did not deploy the website.

## Vercel pause and staging validation

Vercel activity identified the staging project's earlier pause as
`BUDGET_REACHED` under a **previous** cycle's pause-enabled budget. Current
billing/usage was checked privately: the existing Pro subscription's included
usage credit has ample remaining balance and current on-demand spend was zero.
The active budget is notification-only. Staging project
`prj_O61Cyx9WMjc0jljpM9erCiSXsJA0` alone was unpaused; no plan, budget,
spending limit, production project or deployment protection was changed.
PR #48's blocked preview was redeployed and its required Vercel check passed
before the approved merge. Do not put private account balances in this public
repository or its reports.

PR #49 first reviewed staging deployment `dpl_5FfbCqLpg5SkGR3JKKVe31xtcHS6` was **Ready**
with a passing Vercel status. An authorized `vercel curl` GET of
`/homework-pdfs` returned HTTP 200 and rendered HTML containing the answer-first
homework section, fraction example, practice anchor, answer disclosure, canonical
marker and existing `/subscription` destination. A separate unauthenticated
request returned HTTP 302 to Vercel SSO and `X-Robots-Tag: noindex`; preview
protection remains active. The CLI request uses authorized deployment access,
so its 200 does **not** show public accessibility. After owner Vercel sign-in,
the protected preview was visually inspected at **1280 × 900** and **375 × 812**:
no horizontal overflow, readable answer and worked steps, and expandable
reasoning for all three practice answers. The canonical remained the public
homework URL and the practice anchor was present. Header trial link reached
`/sign-up?next=/subscription`; anonymous `/homework` and `/subscription`
reached `/access?next=...` with account/code choices. No code, signup, checkout
or payment was submitted. The signup page displays a separate pre-existing
confirmation-delivery verification warning; PR #49 did not change that flow.
The branch was then merged with current `main`, preserving its newer production
authentication fix. Final staging deployment `dpl_HHzgXSVcmG6W2WvooT2URqkhA2M3`
passed both PR checks and was visually checked again at 1280 × 900 and
375 × 812. It had no horizontal overflow, showed the original example and
three expanded answer explanations, and retained the same trial, account/code,
homework and subscription destinations. The reviewed preview is
https://mathnexa-platform-staging-ozkxxs14p-bright-path-ed-tech.vercel.app/homework-pdfs.
Existing live-page Lighthouse scores predate PR #49 and are not its result.

The source diff adds two semantic sections: a parent practice routine and
`3/4 − 1/8 = 5/8` with equal-part reasoning, a misconception, three checked
practice answers and a stable anchor. It leaves prices, catalog facts,
authentication, subscription, payment, access codes and paid-content gates
unchanged. Exact arithmetic was independently checked. Prior validation on the
application implementation commit: production build, typecheck, targeted ESLint,
50 public page/catalog tests; hosted full-scope run
[46026413021](https://github.com/DesmondQuayson/math-word-hunt/actions/runs/46026413021)
passed 45 SEO tests. The combined staging tree also passed a fresh workspace
typecheck after a locked dependency install. PR #49's later application diff
remained limited to the homework page. No new
search traffic, AI visibility, backlink, ranking or payment outcome is claimed.
See [content review](AEO_CONTENT_REVIEW.md) and [mobile diagnostic](MOBILE_DIAGNOSTIC.md).

## Production release verification

The owner approved the reviewed release subject to normal checks. PR #49 merged
without bypassing protections. The existing manual production pipeline preflight
identified `dpl_JAfePUe4JCBBKrywkrPerT2xhJNi` (v1.2.70) serving the apex.
A non-aliased production candidate `dpl_2HX4ZnQ3N1qksrnr2Kgcqhoq2VGZ`
was built from merged commit `765047f` (tree `8a442040319a1774ae4f77b304634106e01fe610`),
the same tree as final staging. Seven candidate probe groups passed, including
health, unsigned webhook rejection, canonical redirects, scheduler denial and
image handling. The candidate was promoted; the former deployment remains the
rollback target. The established live pipeline passed **21/21** probe groups:
apex identity, webhook and public routes, private no-store redirects, product
and game access, admin/scheduler/fixture denials, security headers, images and
no server errors. The live `/homework-pdfs` browser page showed the example
and production catalog at 375 and 1280 px without horizontal overflow, with
the public canonical and expected homework/trial links. No signup, purchase,
code redemption or payment was submitted. No migration, environment variable,
budget, access policy or second scheduler changed.

## Remaining dependencies and owner action

1. **Observe the released page:** recheck Search Console indexing and complete
   28-day windows after recrawl. The release establishes the actual website
   improvement, not a ranking, conversion or AI citation effect.
2. **Direct Google access and limited GA4 discovery:** the owner identity named
   in the private conversation can open GSC's `sc-domain:mathnexa.com`
   property; its Links and beta generative AI reports were read-only inspected.
   Analytics still shows “Start measuring” for this identity. Its Google Ads
   Data Manager has no linked GA4 property, and the GA4 link panel lists no
   unlinked property it manages. The Ads Data Manager's direct link **does**
   open the authorized `GTM-53VDQ6ZL` workspace, although Tag Manager's generic
   account list was empty. That workspace has zero pending changes and exactly
   one tag (`Google Ads AW-18462869878`, Initialization — All Pages) and one Ads
   destination. The live page, published container and repository evidence have
   no `G-...` GA4 ID. This does **not** prove a property is absent under another
   account. No GA4 account/property/stream, traffic, conversion or owner has
   been verified. Do not repeat a generic sign-in request. The reviewable
   [first-setup proposal](GA4_SETUP_PROPOSAL.md) under the current identity
   specifies `MathNexa` / `MathNexa Website`, main-host public-page coverage,
   `America/Chicago`, USD and safe tag/consent checks. Account/property/stream
   creation awaits owner approval and any terms acceptance; GTM/application
   publication awaits a separate staged review. The authenticated GSC UI
   rechecked the exact 28-day Web
   comparison 2026-10-28–11-24 against 2026-09-30–10-27, then applied a
   main-host Page regex and checked 2026-11-18–24 against 2026-11-11–17.
   Counts are reported only in the private conversation, not public files.
   Google's UI warns filtered totals may be partial; do not subtract filtered
   figures from domain-wide totals. The latest date avoids the newest
   processing days, but final-data status is not API-verified. GA4 sessions,
   conversion events and payments remain unavailable, not zero.
   GSC-only API authorization is independent of GA4. The accessible Cloud
   projects are Default Gemini Project and ShowMe Math Lab; the latter's Google
   Auth overview has no configured consent screen/OAuth client and the Search
   Console API still shows **Enable**. Its TTS service account is unrelated.
   **Owner action:** designate an appropriate Cloud project (whether the
   existing ShowMe Math Lab project is acceptable or a dedicated MathNexa
   project), accept any required Google terms, and complete consent for only
   `webmasters.readonly` under the GSC-authorized identity. Keep the OAuth
   client/token in a private credential manager and designate private output
   outside Git; no token in chat, public repo, Actions log or report branch.
   Add `analytics.readonly` only after a GA4 property exists with Viewer access.
   [GOOGLE_ACCESS](GOOGLE_ACCESS.md) has direct API commands, including a
   separately tested GSC-only baseline mode that needs no GA4 property. No
   live direct API request, GA4 baseline or verified conversion event yet; no
   Windsor purchase.
   Durable private cloud analytics needs separately approved credential
   hosting/storage within the **one** scheduler.
3. **Payment baseline:** an authorized billing owner identifies a private
   aggregate source/storage for genuine new payments, renewals, refunds, access
   codes and test-account exclusions. No billing values or customer data may
   enter the public workflow.
4. **AI visibility:** GSC's beta generative AI report showed nonzero impressions
   for an authenticated 28-day UI range. Those are **not** AI answer mentions,
   citations or referrals. [GEO_MEASUREMENT](GEO_MEASUREMENT.md) and the fixed
   panel can account for real consumer-surface answers; zero such answers have
   been observed and mention/citation rates remain unavailable. No paid
   provider fallback is configured.
5. **Backlinks:** GSC Links UI gave a partial external-link snapshot; one public
   linking article was independently opened. No export or referral dataset has
   been saved, and feed/social entries need separate classification.
   [BACKLINKS](BACKLINKS.md) has three additional researched channels and unsent
   individualized drafts. Verify the live public asset and truthful affiliation
   before seeking recipient-specific approval for any outreach.
6. **Upstream and future host:** `AgriciDaniel/claude-seo` is pinned/reviewed at
   `c067311b497eff49110b73d4be33bdd3d7e6b40d`, with a narrow hash-checked
   native Codex adapter. Full Claude commands/hooks and fresh native Claude
   loading remain unverified. Do not claim an assistant handoff or spend credits.

Current working tree also contains unrelated concurrent authentication and
owner-review files. Do not stage, commit, discard or overwrite them as part of
SEO work. Recheck branch/run state before further edits. Public source and
report branches must remain free of analytics, customer, revenue and credential
material. Rollback only reviewed SEO/content changes; retain report history.
