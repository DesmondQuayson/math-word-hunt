# Private cloud reporting — original standalone proof

**November 29 update:** the owner credential step and full coordinated flow are
now verified and enabled. See [current coordinated execution](COORDINATED_REPORTING.md)
for actual run/source/report evidence, expiration and renewal. The standalone
proof below remains dated historical evidence, not the current connection blocker.

November 28, 2026, America/Chicago. This is sanitized connection/execution
evidence. Measurements, Google identifiers and the retrieved report remain private.

## Verified resources and cost controls

The owner approved private repository `DesmondQuayson/mathnexa-private-reports`
and dedicated keyless identity `mathnexa-seo-reader`. The repository was created
private, with only the owner listed as collaborator. Actions remained disabled
until the cost and property grants were checked. No service-account key or Google
OAuth secret was uploaded; private repository Actions secrets count was zero.

A new **repository-scoped Actions product budget of $0** was saved, then reopened:
amount 0, **Stop usage when budget limit is reached checked**, and the provider UI
states spending will not exceed the budget. This is a persisted stopping control,
not an estimate or notification-only alert. Unrelated account budgets were not
edited. GitHub documents that product budgets with stopping enabled block further
paid usage; the included-usage table covers compute and Actions storage.
Sources: [budget enforcement](https://docs.github.com/en/billing/how-tos/set-up-budgets),
[included compute/storage](https://docs.github.com/en/billing/reference/product-usage-included).

Post-proof UI recheck still showed $0 spent / $0 budget and **Usage blocked**;
the saved edit form again showed amount 0 and Stop usage checked. No setting was
changed during that recheck. Future jobs may be blocked by the cost guard; do not
raise it to keep reporting running. Successful included execution does not waive
the stopping condition.

Only standard Ubuntu runners, five-minute private jobs, pinned checkout/setup-node,
no npm installation, no artifacts/cache/LFS/Packages/custom images or paid storage
are used. Reports are capped at 2 MB and stored on the private Git `reports`
branch. The successful proof had zero Actions artifacts. Do not increase the
budget to overcome a block. No deliberate exhaustion/charge experiment was made.

## Google billing correction

The earlier handoff's assertion that MathNexa SEO had no billing link was
inaccurate. A fresh authorized **billing account management project list** showed
MathNexa SEO already linked. No billing attachment or change was made by this
work; the origin/time of the existing link was not established. The owner then
explicitly approved using that existing link **for free IAM/reporting APIs only**.
ShowMe Math Lab, account budgets and other services were left unchanged.

Google's [federation pipeline guide](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines)
does require billing enabled. The actual successful proof used the existing linked
project: it does **not** demonstrate federation in an unbilled project. IAM API
use is [free of charge](https://cloud.google.com/iam/pricing); GSC API use is
[free subject to quotas](https://developers.google.com/webmaster-tools/pricing).
No paid execution, Google storage, AI, billing attachment or plan was enabled.
If the owner later requires an unbilled project, stop and review an explicit
alternative, such as approved production-status read-only OAuth with private
secret storage; do not silently switch credentials or promise durable Testing tokens.

## Minimum access and trust

- Reader has no project-level role and no downloadable keys.
- GSC domain property: **Restricted**, not Full/Owner. Initial new-account lookup
  returned email-not-found; a later bounded retry saved Restricted successfully.
- GA4 selected property only: **Viewer + No Cost Metrics + No Revenue Metrics**.
  No account-wide, Ads, payment, site-editing or user-management grant.
- Workload Identity User on this service account only, bound to the immutable
  private repository ID attribute. Provider condition additionally requires exact
  immutable owner/repository IDs, private visibility, main ref, exact
  `.github/workflows/private-report.yml@refs/heads/main`, and workflow_dispatch.
  GitHub issuer and provider-specific default audience are fixed.
- No wildcard trust or broad Token Creator/Editor role. Private Actions allow only
  the two reviewed action SHAs, enforce SHA pinning and default to read permissions;
  the reporting job alone requests private contents write and id-token write.

Two initial proof attempts failed at impersonation (HTTP 403), not API success.
The old guessed default subject did not match the real issued subject; the final
report independently confirms that mismatch without retaining a JWT. Mapping the
immutable repository ID and replacing/removing the old subject binding resolved
the denial while retaining branch/workflow conditions. No project role was added.

## Real hosted execution and persistence

Private manual run **46223338022** succeeded from source
`4cd786fd782c3a094250978e511609f83a15e3c2`. Capture was
`2026-11-29T04:07:58.949Z` (November 28, 22:07 CST).
The report was independently fetched/reopened at `04:38:38 UTC` and a restricted
local copy reopened outside Git/OneDrive. Only owner/SYSTEM/admin have file access.
Private report commit: `e80875c8c6f1bae3a7f6483a5a606c333d7eb7f0`.

Actual evidence:

1. GitHub OIDC → Google STS succeeded; a separately issued wrong-audience token
   was rejected. Google validates the signature; local decoding is only a guard.
2. A 60-second impersonated credential performed a real Admin read. The hosted
   process waited for its natural expiry and observed HTTP 401, then minted a new
   credential without a browser, desktop credential or personal OAuth token.
3. Admin responses matched the approved account/property, main web stream,
   measurement ID, main-host URI, Chicago and USD. Data API responded successfully.
4. GSC identified the exact domain property with Restricted access and returned
   four final-data requests (current/prior seven and 28 days, main-host Web).
5. The worker saved outside checkout, rechecked repository privacy and published
   without force push using a checked parent; it re-read the private remote report.
   An independent owner process retrieved and validated it again. Logs were checked
   for the known property/measurement identifiers and measurement payload markers;
   none appeared. No raw responses or credentials are logged.

Routine credentials request 600 seconds. This proves real short-lived expiry and
renewal in the hosted proof, not indefinite availability, future permissions,
revocation handling in every scenario, or delivery of the first scheduled event.
Local External/Testing OAuth still has its usual seven-day risk; this keyless
cloud proof does not use those local grants and is independent of that expiry.

Private main `41ff68b8dc80d3d351cac35f9ccd7463bf110f76` subsequently adds tested coordinator-parent validation.
The original auth/report proof remains tied to that source. At this earlier
checkpoint full coordinated dispatch had not run. Five private boundary tests
and all 55 public SEO tests, including dispatch tests, passed. A fresh bounded public audit used 12 requests
with zero findings. No website/Ads/consent/GTM/access change was made.

Public PR #62 merged after both normal checks at `7290b8b`. Main manual run
46227028922 then passed public-checks and correctly skipped private dispatch.
Its public remote report commit `d18910ca6655b94cbce943c80fb9e154e86f285e` was
independently retrieved and matched that exact run/source. This establishes the
updated coordinator's public path and disabled gate, not full coordinated delivery.

## One schedule and completed connection

The existing public workflow remains the only cron: Monday **07:00 America/Chicago**.
Its prepared extra job waits for the successful public audit/persistence, then
dispatches one fixed private main workflow with **only the public run ID**. It
passes no Google credentials or reports. The private workflow has workflow_dispatch
only and validates the real recent successful parent, is idempotent by parent ID,
and records manual versus scheduled provenance. It briefly waits for the dispatching
parent to finish. A private failure cannot stop the public audit/report persistence.

**This connection is now enabled:** owner-created secret placement and metadata
were verified, including only this private repository, **Actions read/write +
mandatory Metadata read**, no Contents/user permissions, and actual February 27,
2027 expiration. The ordinary public GITHUB_TOKEN is not used across repositories.
Keep the value only in encrypted `MATHNEXA_PRIVATE_DISPATCH_TOKEN`; it was not read
or displayed by the agent. Actions access includes workflow/log management; private logs
must continue to contain no analytics or credentials. The dispatcher tests that
it cannot read the known private README and rejects an overbroad credential.
Source: [fine-grained token permissions](https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens).

The real negative contents-read check and complete manual coordinated test passed;
the enabled variable is true. Inspect the first actual schedule event separately.
Token expiry/revocation must stop private reporting safely. Renew as recorded in
COORDINATED_REPORTING; no broad owner CLI grant was silently borrowed for recurring use.

November 28 QA remains excluded. GA4's November 27 access probe is diagnostic;
business comparisons have no complete post-QA history yet. Paid subscriptions
remain unavailable without an authorized aggregate billing source. GSC clicks,
GA4 sessions and paid subscriptions stay separate; no SEO/GEO/payment lift is claimed.

Rollback: disable the private workflow/pool or the coordinator enabled variable,
retain the $0 budget and private report history, and revoke only its narrow grants
if retiring it. Leave the public monitor, owner access and production untouched.
