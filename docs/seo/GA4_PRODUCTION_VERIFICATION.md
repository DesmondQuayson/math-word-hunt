# Eight-public-page GA4 production verification

Observed November 28, 2026, America/Chicago. These are controlled QA observations,
not traffic growth, subscriber conversions or a business baseline.

## Release identity and normal checks

The owner approved PR #56 merge and publication in chat. Both Vercel checks were
successful and GitHub reported MERGEABLE. It merged without bypass at
`528d9ebc794e8d76404df20bd6f4812543169e20` (19:32:48 CST). The clean isolated
worktree's application tree matched certified staging commit
`ee0126c2078b65a0bc5c9a1955ad47bdcdf11991` exactly. The passing 242 affected tests,
typecheck and targeted lint were reused; no application changes were made here.

Production project only received `MVH_GA4_PUBLIC=production-reviewed` and the
verified stream's `MVH_GA4_MEASUREMENT_ID`. No value is copied to this report.
The established `run-nextjs-hotfix-production.mjs` pipeline passed preflight,
built a non-aliased production candidate, passed all seven candidate probe groups,
promoted it, and passed all **22** current live probe groups. The non-aliased
candidate page/frame requests canonical-redirected without serving GA4 commands.

| Item | Verified value |
| --- | --- |
| Source | PR #56 merge `528d9eb` |
| Candidate / live | `dpl_9jdJHv9ENyrHs9K3t98TNCj86CDf` |
| Candidate URL | https://mathnexa-platform-production-8z8njzlvx-bright-path-ed-tech.vercel.app |
| Apex | https://mathnexa.com |
| Retained rollback | `dpl_2HX4ZnQ3N1qksrnr2Kgcqhoq2VGZ` |
| Prior artifact | https://mathnexa-platform-production-jm1bzflaq-bright-path-ed-tech.vercel.app |

Local pipeline evidence files are in the operating system's temporary directory,
named `mathnexa-nextjs-hotfix-production-{stage}-{timestamp}.json`. They are not
a durable private analytics store. Stage evidence includes preflight
`1795916064026`, deploy-preview `1795916187324`, probe-preview `1795916277062`,
promote `1795916346896`, and probe-live `1795916385855`.

## Actual production receipt and consent

A newly opened native Opera private window provided an anonymous session separate
from owner logins. Browser privacy settings, geography and consent were not
spoofed. Native DevTools Network showed the production GA4 library returning 200
and Google's `www.google-analytics.com/g/collect` returning **204** for the intended
Homework `page_view`: canonical `https://mathnexa.com/homework-pdfs`, title
`Math homework PDFs`, blank referrer, `gcs=G111`, `npa=1`, and **no debug parameter**.
The synthetic query and fragment were absent. This is an actual Google collection
response from the production runtime, beyond merely seeing a tag/frame in HTML.

The authorized Google Realtime pages report also contained the Homework path.
Its window overlaps staged QA and does not individually identify the production
request. Do not present that aggregate as an isolated production session count.
The earlier final-candidate DebugView evidence remains staging evidence; live
debugging was deliberately not enabled.

The existing Privacy page's **Turn off ad measurement** control was used in this
anonymous QA window. The UI confirmed withdrawal. Subsequent public requests
returned 204 with `G100`, `pscdl=denied`, `npa=1`, and no debug parameter. The
preference persisted through reload, direct visits and browser Back. This is the
existing advanced Consent Mode behavior: denial permits cookieless pings rather
than requiring zero Google network traffic. No grant command was injected.

All eight exact approved public paths received 204 for their intended sanitized
page_view after withdrawal:

| Path | Sent title |
| --- | --- |
| `/` | MathNexa |
| `/about` | About MathNexa |
| `/online-math-prep` | Online math preparation |
| `/math-games` | Math games |
| `/math-games/math-tug-of-war` | Math Tug of War |
| `/homework-pdfs` | Math homework PDFs |
| `/quiz-pdfs` | Math quiz PDFs |
| `/help` | MathNexa help |

Locations contained no QA query or fragment and referrers were blank in this
direct-entry session. No raw request URL, browser identifier or cookie is saved
in this public evidence.

## Exclusions and existing product behavior

Direct browser visits to `/sign-in`, `/account`, `/subscription`, `/homework`,
`/admin` and `/checkout` showed **zero GA4 library or collector requests**.
Account, subscription and homework reached their existing access gate. Admin
remained concealed (404 in live probes); checkout was not found. An actual Help
footer Subscription click reached `/access?next=/subscription` without a new
protected-page event. The log retained only the prior public Help hit. Browser
Back produced a new public Help hit with persisted denied consent.

All 22 live pipeline groups passed: correct apex, unsigned webhooks rejected,
host redirects, public pages, no-store private gates, protected product/game
routes, admin/scheduler/fixture denial, forged-access rejection, security headers,
images and remote/traversal image refusal. No checkout, signup, access-code
redemption, trial or real payment was submitted. The released homework example
and existing product content remain in the certified application tree.

## Ads preservation and limits

The Ads GTM implementation, destinations and server conversion imports are
unchanged; no GTM publication occurred. Before release the existing Ads
`www.google.com/ccm/collect` request returned 200 with G111 and npa=1. The first
post-release granted page load also showed that Ads collector returning 200.
After opt-out, the Ads tag attempted a G100/npa=1 image ping to
`pagead2.googlesyndication.com/ccm/collect`; the browser reported **blocked:csp**.
The source diff preserves the earlier Ads CSP lists and only conditionally adds
the reviewed GA collector hosts. This is an inherited policy restriction by source
comparison, not proof of a successful denied-consent Ads ping. It was not relaxed
to make a test pass. No conversion delivery or payment was tested.

Physical GPC-enabled and non-US sessions remain untested; existing policy tests
cover their branches. Very brief visits, blockers and frame disposal can lose
public events. Only the four reviewed search referrer origins are retained;
broader AI/referral attribution and the ShowMe journey remain unavailable.

## QA separation, reporting and rollback

Exclude November 28 and the entire QA period from business reporting. The first
eligible complete Chicago day is **November 29**, after processing and freshness
verification. The earliest full seven-day post-release window is November 29–
December 5; the earliest full 28-day window is November 29–December 26. A preceding
GA4 window has no established tracking and must be unavailable, never zero.
Any later QA session needs its own excluded interval; this release adds no new
event, user identifier or QA parameter to collection.

Read-only OAuth, actual API requests, private saved reports and unattended token
refresh are still unverified. The private local output folder has been created
with protected Windows ACLs, but is empty and cannot run when the device is off.
The single public SEO workflow remains active and contains no private analytics.

For rollback, run the established pipeline's `rollback` stage with
`RELEASE_ROLLBACK_DEPLOYMENT=dpl_2HX4ZnQ3N1qksrnr2Kgcqhoq2VGZ`, then verify apex
identity and live gates. That retained artifact predates GA4 activation. Remove
the Production `MVH_GA4_PUBLIC` switch before a future reviewed rebuild if disabling
future collection. No GTM rollback or Google data deletion is part of this action.
