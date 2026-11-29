# Coordinated private reporting — November 29, 2026

The approved connection is **enabled**. This is deterministic reporting, not
continuous Codex/Claude or paid AI execution. Production tracking, Ads, consent,
GTM, payments and access gates were not changed.

**Later evidence checkpoint:** the owner-completed dashboard review now supports
a separate [bounded private payment baseline](PRIVATE_BILLING_SOURCE.md), and
historical GSC UI/API parity is verified. These are dated private evidence, not
new recurring workers. The coordinated Google-only worker remains unchanged and
does not acquire or refresh Stripe data. Retain its original run/source limits.

## Verified credential and cost boundary

The owner generated and saved the fine-grained token. The public repository's
Actions secret API confirmed **MATHNEXA_PRIVATE_DISPATCH_TOKEN**, created/updated
`2026-11-29T09:23:02Z`. The value was never retrieved, displayed or copied by the
agent; the owner performed credential entry. GitHub's saved token metadata showed:

- Only `DesmondQuayson/mathnexa-private-reports` selected.
- Actions read/write and mandatory Metadata read-only; no Contents or user permissions.
- Actual expiration **February 27, 2027**; the UI did not establish an exact hour.

The real public dispatch job also attempted the known private README read. It
could not read it, then successfully dispatched the fixed private workflow.
Actions permission includes workflow/log/artifact management, so private logs
must remain sanitized and private report artifacts must never be uploaded.

Before execution, the repository-scoped **$0 Actions product budget** was reopened:
amount 0, **Stop usage checked**, provider statement that spending will not exceed
the budget. Unrelated budgets were not edited. This covers metered Actions usage;
reports use ordinary private Git rather than Actions artifacts/cache/LFS/Packages.
After the final coordinated test, the saved edit form again showed amount 0,
Stop usage checked and the same enforcement statement; it was canceled unchanged.
The verified private runs used no artifacts/caches and no Google Actions secrets.
Never increase this budget to overcome a block. See [cost/billing evidence](PRIVATE_CLOUD_VERIFICATION.md).

MathNexa SEO's **existing** Google billing link was previously discovered and
explicitly owner-approved for free APIs only. No new link or paid service was
enabled. These tests do not prove federation in an unbilled project.

## Real end-to-end proof

The initial coordinator run 46247463422 launched successful private run 46247515593,
but its acknowledgement check expected legacy HTTP 204. GitHub REST 2026-03-10
now documents HTTP 200 with run details. [PR #64](https://github.com/DesmondQuayson/math-word-hunt/pull/64)
validated the returned run ID/URLs for the fixed repository, retained legacy 204
support and kept private details out of stdout. It merged after normal checks
at `49925a3f7236e109a0e311869c8e0e50b104d390`. All **56** public SEO tests passed.
Source: [current dispatch response](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event).

Corrected public run **46248548296** passed both audit and dispatch; private run
**46248610527** passed Google reads and remote saving. An independent process
retrieved/reopened its private report and scanned both logs. The private report
commit was `bc47f2445a477f3fa7f72905f81d60ba2324d793`.

A useful baseline improvement then added eligible dated GA4 sessions separately
from current/prior comparison pairs. Private source
`fa6687663bd4b00a4d0aa625f79d954ee610fb97` passed **six** focused boundary/date tests.
Final public run **46249715391** and private run **46249768500** both succeeded.
Public source remained `49925a3`; no application or tracking change was involved.
Capture was `2026-11-29T09:55:43.359Z` (03:55 CST); independent retrieval/reopen
and both-log scans passed at `09:57:53 UTC`. Private report commit:
`8ecba5e92180e4d4afca993fcf837c67af358a42`; public report commit:
`04e0b936858e11dbad083d86ca3e4ef1b7a57aa0`. The new no-eligible-day field and
unavailable comparisons were explicitly verified. Private JSON and restricted local copies remain
outside this public repository and OneDrive.

The chain verifies public audit → Actions-only dispatch → private workflow →
GitHub OIDC/Google STS/service-account impersonation → actual GSC/Admin/Data reads
→ private Git saving → independent retrieval. Both properties/stream, Chicago/USD,
main hostname and QA exclusions were checked. Logs were scanned for configured
private identifiers, token patterns and measurement payload markers; none found.
Dispatch acceptance alone is not proof that a private report finished.

The earlier standalone proof 46223338022 actually used a 60-second credential,
waited for natural expiry/HTTP 401, then minted another credential. Routine jobs
request 600 seconds. This does not guarantee future grants/provider availability.
No local OAuth token or owner computer is needed by the hosted worker. Local
External/Testing OAuth still has its separate usual seven-day limitation.

## Exactly one recurring schedule

Only the existing public workflow `432326706` has cron: Monday **07:00
America/Chicago**. The private worker has **workflow_dispatch only**, no cron.
Remote workflow inventory/source checks confirm this. The coordinator passes only
the public run ID, never Google credentials or a private report. The private
worker verifies the successful recent parent, exact repository/branch/workflow,
private visibility and immutable IDs; parent IDs deduplicate repeated requests.
Its source records manual versus scheduled provenance.

`MATHNEXA_PRIVATE_REPORTING_ENABLED=true` is saved; private Actions remains enabled
with only the two pinned action SHAs allowed. Public monitoring persists even if
private dispatch fails. Consumers must check captured time and the expected
parent/run: a failed private run leaves old history, not a new zero-valued report.

**These were manual coordinated runs.** The first actual `schedule` event is
still pending, nominally November 30, 2026 at 07:00 CST. Check both jobs and both
remote reports after that event; GitHub may delay/drop schedules. No second SEO
automation or paid model fallback was created.

## Measurements and remaining gaps

- GSC final-data current/prior seven/28-day references are saved privately.
  November 29 owner-grant freshness checks now verify November 27 complete and
  November 28 incomplete using actual `firstIncompleteDate` metadata and final
  rows. Historical UI/API parity is separately verified; the fresh November 27
  comparison has API/source evidence, not a new UI check. This local capture
  does not modify the conservative cloud worker or establish post-release lift.
- Eight approved public URLs returned real indexed-version inspection responses,
  saved privately. This is not live indexability testing, an indexing request or
  evidence every URL is indexed. [Inspection API scope](https://developers.google.com/webmaster-tools/v1/urlInspection.index/inspect).
- GA4's November 27 access probe is diagnostic. November 28 QA is excluded.
  Eligible dated sessions will cover at most 28 post-QA days, with a conservative
  three-day processing delay; partial history is labeled separately. Full seven/
  28-day comparison pairs remain unavailable until both periods exist. At this
  checkpoint no complete processed post-QA business day is available, not zero.
- The original Google-only run supplied no paid-subscription measurement. Later
  authorized direct/dashboard reads now establish a separate dated private billing
  baseline; this does not add Stripe access to the scheduled worker.
  See [private billing source boundary](PRIVATE_BILLING_SOURCE.md).
- A GSC More sample links CSV and classified inventory were saved privately;
  sample coverage, feed duplicates, social sources and referral limits remain.
  Outreach is unsent; no consumer-AI panel observations or ranking lift is invented.

## Renewal and recovery

Renew **before February 27, 2027**:

1. Owner creates a replacement fine-grained token with the same single repository,
   Actions read/write, Metadata read and no Contents/user permission; record its
   actual expiration. No classic broad repo token or silently borrowed CLI token.
2. Owner enters it directly into the same encrypted Actions secret. Verify name/
   placement/timestamp without retrieving its value. Do not paste it in chat/files.
3. Run the existing public workflow manually with `private_report=true`. Verify
   negative contents access, both job results, private Google report/provenance,
   independent retrieval and sanitized logs under the unchanged $0 hard stop.
4. Only after replacement works, owner revokes the superseded credential.

If expired/revoked/unavailable, private reporting must be marked unavailable;
do not change budgets, widen roles or fabricate zero measurements. Set the enabled
variable false to stop only private dispatch. If retiring it, revoke its narrow
property/impersonation grants or disable the pool; retain private history and
the $0 budget. The public monitor and production remain unchanged.
