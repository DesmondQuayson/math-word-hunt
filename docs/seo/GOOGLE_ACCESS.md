# Direct Google access and private baseline

**Verified connection update:** Both separate read-only grants now work. Encrypted tokens, live GSC and Analytics Admin/Data requests, independent fresh-process refresh and restricted private saving were verified. Analytics metadata matches the approved MathNexa account, property and stream. No further Google consent is needed. Historical GSC UI/API parity is now verified; processed post-QA GA4 sessions remain unavailable. Payment aggregates are separately dashboard-reconciled in [the private baseline](PRIVATE_BILLING_SOURCE.md); no traffic attribution is inferred. Exclude November 28 QA. See [API verification](GOOGLE_API_VERIFICATION.md).

**November 29 cloud checkpoint:** the complete public-monitor/private-worker/Google/private-report chain passed and is enabled. Exact secret scopes/placement and February 27, 2027 expiry were verified without reading its value. [Coordinated reporting](COORDINATED_REPORTING.md) records sources/runs, retrieval, log checks and renewal. The existing billing link is approved for free APIs only. First actual schedule and processed GA4 business periods remain pending. The one-off private billing capture adds no recurring worker or credentials to this Google pipeline.

**Earlier setup/procedure notes below are historical where they describe absent grants or an unbilled project.**

**Latest checkpoint:** owner completed the approved first GA4 setup. Authorized
UI verifies MathNexa / MathNexa Website / MathNexa Main Website, main-host stream,
Chicago time and USD. Enhanced measurement is off. IDs stay in private
conversation/deployment configuration. No historical baseline exists. Approved
PR #56 merged as `528d9eb` and its reviewed production candidate was promoted.
GA4_PRODUCTION_VERIFICATION.md records Google 204 receipt for eight intended
public paths, consent withdrawal, six exclusions, navigation, preserved Ads and
the inherited denied-Ads CSP limitation. GTM was not published. No reporting
OAuth grant exists yet. The
earlier discovery notes below are historical; do not create another property or
repeat setup approval. GSC-only authorization remains independent.

**Current authorization checkpoint:** the owner completed agreements. Search
Console, Analytics Data and Analytics Admin APIs are verified Enabled in MathNexa
SEO, without billing. The dedicated desktop reporting client exists; External /
Testing contains only the approved owner. The owner's downloaded JSON was matched
locally to the approved project/client and moved to the requested private path.
No destination existed; source removal, restricted file ACLs and a DPAPI client
copy/recovery comparison were verified without displaying credentials. Both
source tabs remain at Google's unverified-app notice and no token exists yet.
Personally complete the prepared separate GSC/GA4 read-only grants. No duplicate
client, download or repeated sign-in is needed. See the exact helper,
private storage evidence and remaining steps in GOOGLE_OAUTH_RUNBOOK.md.

The private destination has been created under the owner's real local
AppData `MathNexa/seo-private`, outside Git and OneDrive. Inheritance is disabled
and only owner, SYSTEM and local administrators have full control. Recheck ACLs
before writing credentials; do not confuse this local folder with private cloud
storage. Windows CurrentUser DPAPI canary encryption/decryption and private
configuration/status writes now pass with PowerShell 7; real tokens/refresh/API
results remain pending consent. PRIVATE_CLOUD_PLAN.md records the hosting/cost
and durable-identity proposal, not an activated private executor. Use an absolute
path at execution; the sandbox's
LOCALAPPDATA variable can point at a different, ephemeral directory.

Exclude all November 28 setup/staging/production QA from business reports. The
first eligible complete Chicago day is November 29, subject to processing. The
first full seven-day window ends December 5 and first 28-day window December 26;
preceding GA4 coverage is unavailable. GSC can run its own historical comparisons
as soon as its narrow grant exists, without waiting for GA4 history.

2026-11-27 discovery found no authorized GSC/GA4 environment connection, gcloud
installation, ADC file, or upstream Google OAuth profile at the documented local
paths. The available Supermetrics connector returned NOT_AUTHENTICATED for both
GSC and GA4; it is not used as a dependency. Windsor is not required or used.
Existing GTM/Ads tags do not establish a GA4 property or correct event tracking.
No analytics values, credentials or customer records were collected or committed.
On 2026-11-28, the signed-in Google Cloud console for `showme-math-lab` showed
Google Auth Platform unconfigured and no OAuth clients. Its existing TTS service
account is for another purpose; do not reuse or expand it for analytics.
The same signed-in identity opened Search Console's `sc-domain:mathnexa.com`
property and its Performance, Links and beta generative AI reports. That is
authorized UI access, **not** an API token. A read-only GSC comparison used the
exact windows 2026-10-28–11-24 and 2026-09-30–10-27; its totals and page rows
were discussed privately, not committed. The latest date avoids Google's newest
processing days, but final-data status has not been verified through the API. The
GA4 UI showed setup/onboarding for this identity, so GA4 property access is not
established. On 2026-11-28, read-only Google Ads Data Manager inspection under
that identity showed an Ads-only tag destination and no linked GA4 property;
the GA4 linking panel listed no unlinked property managed by this identity.
Tag Manager's generic account list was also empty for it. Subsequently, the
Google Ads Data Manager's direct container link opened the authorized live
`GTM-53VDQ6ZL` workspace: zero pending changes, exactly one tag (`Google Ads
AW-18462869878`, Initialization — All Pages), and one Ads destination. No GA4
tag or destination was listed. Repository source loads that container, not a
verified GA4 measurement ID. A separate connected Google identity exists, but
its Analytics access has not been tested. These
findings do **not** prove that a GA4 property does not exist under another
account. The current Analytics browser account switcher offers only the
signed-in identity that sees onboarding, so checking an existing owner account
requires an owner sign-in. GSC counts and URL-level export data remain outside
this public file.

After the owner's November 28 sign-in handoff, Analytics still showed the
"Start measuring" onboarding screen for the same sole browser identity.
Tag Manager's generic account list still listed no account; the direct Ads
container link above did provide read-only configuration access. A fresh live
`/homework-pdfs` DOM inspection
found the root-layout GTM script but no direct GA4 measurement ID or Vercel
Analytics script. The public, published `GTM-53VDQ6ZL` container response was
read separately: it contained the Google Ads destination `AW-18462869878` and
no `G-...` measurement ID. This is evidence about the currently published
container, not proof that no GA4 property exists elsewhere or that every
visitor's consent-dependent network activity is absent. No tag was changed.
The available browser did not expose the GA4 owner identity, account, property
ID, stream ID or stream hostname, so none of those can be truthfully verified.

Search Console's domain property was rechecked in its authenticated UI. The
Web report compared the exact 28-day windows 2026-10-28–11-24 and
2026-09-30–10-27. It then used Page > Custom (regex) with
`^https://mathnexa[.]com/` to isolate the main host, and compared complete
seven-day windows 2026-11-18–24 and 2026-11-11–17 with the same filter.
Visible page rows matched the main host. Counts remain in the private
conversation, outside this public repository. Google's UI warns that filtered
chart totals and table results can be partial. The domain-wide and page-filtered
figures use different aggregation and must not be subtracted from one another.
These are dated **Google Search visibility baselines only**, not GA4 sessions,
conversions or payments. Final-data status still needs API confirmation.

## Exact connection needed

An existing MathNexa GA4 property is **unverified**. The limited account,
Ads-link, GTM and repository discovery above found none under the currently
authorized identity; it cannot rule out a property under another identity.
Do not repeat a generic sign-in request. If the owner knows a specific other
property/account, verify its account, property, stream, hostname and owner
before any creation. Otherwise, use [the reviewed first-setup proposal](GA4_SETUP_PROPOSAL.md)
under the owner identity named in the private conversation; account/property/stream creation and tag
publication await their respective approvals. The currently authorized identity
already has read-only GTM container access through the direct Ads link.

GSC-only API authorization proceeds independently. A private grant needs only
`webmasters.readonly`. Add `analytics.readonly` after a GA4 property exists
and the correct identity has at least property Viewer. The full read-only OAuth
scope set is:

```text
https://www.googleapis.com/auth/webmasters.readonly
https://www.googleapis.com/auth/analytics.readonly
```

Use the Search Console API, Analytics Admin API and Analytics Data API. Obtain
the token through an authorized OAuth client/credential manager, never chat or
repository files. Supply it privately as `GOOGLE_OAUTH_ACCESS_TOKEN`. The helper
does not create accounts, request wider scopes, rotate credentials or enable APIs.
Enable the relevant APIs only in an owner-approved Cloud project after reviewing
its terms and data boundary. Do not purchase a connector.

Run discovery first to identify actual permissions and exact property IDs. The
GSC domain property `sc-domain:mathnexa.com` is visible in the authorized UI;
API discovery must verify it separately. Do not sum overlapping properties.
GA4 numeric property ID is unknown. The baseline verifies
a web stream whose default hostname is mathnexa.com before querying.

The owner must also select a private output folder **outside every Git repo**.
The script rejects public CI/GitHub Actions and Git-contained output. On Windows,
the owner should confirm the chosen folder's account ACLs and sync/sharing policy;
POSIX file modes alone are not a Windows ACL guarantee.

### Owner sign-in / consent step, after property identification

The exact missing API grant is a dedicated Google OAuth desktop client in an
authorized project, with a consenting Google identity that can read the
verified MathNexa GSC property. On 2026-11-28, the current Cloud project list
showed only Default Gemini Project and ShowMe Math Lab; the latter's Google
Auth Platform was unconfigured and its Search Console API product page still
showed **Enable**. The API page points to Google API terms. No API was enabled,
OAuth client created, scope granted or token obtained. The unrelated TTS service
account must not be reused. The owner must choose whether ShowMe Math Lab is an
appropriate project for MathNexa read-only API access, or designate a dedicated
MathNexa project; the API itself is [free of charge](https://developers.google.com/webmaster-tools/pricing)
subject to [quotas](https://developers.google.com/webmaster-tools/limits).
Configure the consent screen and client in that approved project, and enable
the Search Console API after any required terms acceptance. Request
**only** `webmasters.readonly` for GSC-only discovery/baseline. After GA4
access is verified, enable the Analytics Admin and Data APIs if disabled and
request `analytics.readonly` as well. The owner completes Google sign-in/consent and keeps the resulting client
identifier/token in a private credential manager; do not paste either into chat
or this public repository. If the current Cloud project is not the approved
project for this access, use the approved project instead. A Cloud project alone
does not grant access to Search Console or GA4; property-level access must be
verified in discovery. The existing direct API helper does not perform OAuth
sign-in itself, so a trusted credential manager must supply its short-lived
access token privately before the commands below run.

```text
node scripts/seo/google-readonly.mjs --mode gsc-discover --output ABSOLUTE_PRIVATE_FOLDER
node scripts/seo/google-readonly.mjs --mode discover --output ABSOLUTE_PRIVATE_FOLDER
node scripts/seo/google-readonly.mjs --mode gsc-baseline --site sc-domain:mathnexa.com --end YYYY-MM-DD --days 28 --output ABSOLUTE_PRIVATE_FOLDER
node scripts/seo/google-readonly.mjs --mode baseline --site sc-domain:mathnexa.com --property VERIFIED_NUMERIC_ID --end YYYY-MM-DD --days 28 --output ABSOLUTE_PRIVATE_FOLDER
```

Use the latest verified complete date, accounting for GSC final-data delay and
GA4 processing/property timezone. `gsc-discover` and `gsc-baseline` need only
the GSC grant; neither requests GA4 data or requires its property ID. Full
`baseline` first verifies the GA4 web stream's default hostname. The helper makes a real
read-only request only after credentials exist. Discovery can save a working
source when the other fails; an unavailable source does not become a zero.
No raw provider errors or data print to stdout. Files contain private data and
must never be attached to public issues, PRs, report history or Actions artifacts.

## Comparison and interpretation

Initial: complete 28 days versus preceding 28. Weekly: `--days 7`, plus a separate
28-day context run within the same workflow. GSC dates are Pacific time; GA4 uses
the property timezone; report scheduling remains Chicago. Verify coverage and
processing status before comparing. The helper records truncation and uses final
GSC data; omitted dates/queries are not proof of no activity.

GSC reports date, page, query, country and device separately, with clicks,
impressions, CTR and position supplied by Google. Query suppression/top-row
limits mean query rows cannot reconstruct site totals. GA4 requests organic
sessions, engaged sessions and users by date/landing page, exact main hostname.
No query strings, user IDs, emails, transaction IDs, revenue or customer dimensions
are requested. GA4 metadata retains thresholding/sampling flags where returned.
Both report queries are restricted to the main hostname. ShowMe tracking and
the cross-subdomain signup journey remain separate, unverified follow-up work.

Next private analysis: reconcile GA4 stream and hostname configuration; inspect
existing signup/trial/checkout/key-event definitions before using them as funnel
steps; map conversion definitions and consent/data gaps. Confirm actual billing
aggregates from the authorized payment system separately (new paid vs renewal,
refunds and currency). A GA4 event or thank-you page is not a verified payment.
Billing access/storage has not been tested for this SEO workflow; do not duplicate
the unrelated operations monitor or export customer records for SEO.

## Cloud boundary

The owner approved and the browser created the dedicated **MathNexa SEO**
project; do not use ShowMe Math Lab. No billing was attached or paid service
enabled. Search Console API activation and Google Auth Platform client setup
await owner terms/consent. Request only `webmasters.readonly` initially.

Recurring access needs offline consent, a refresh token stored in a private
credential manager, verified token refresh after initial access-token expiry,
revocation/error handling and private hosted output. Google's [OAuth token
expiration guidance](https://developers.google.com/identity/protocols/oauth2#expiration)
states that external apps in Testing normally receive seven-day refresh tokens
for scopes beyond basic identity. Inspect actual publishing status and grant
duration before claiming durable access. Do not broaden scopes to solve expiry.
The owner must personally complete consent. Keep client JSON, access/refresh
tokens and reports outside every Git checkout; verify Windows ACLs and sharing
before saving. No credentials or private report have been created or stored yet.
The local ACL-protected destination is prepared, but client creation, offline
consent, token encryption/storage and a successful refresh remain pending.

This helper is a prepared direct-API path, **not a configured private cloud job**.
An access token is short lived. Reliable unattended analytics needs owner-approved
private hosting/storage plus a durable OAuth/service-identity credential grant.
Do not place it in this public workflow or add a second scheduler. Extend the
single executor only after private execution and recovery are verified. No paid
AI execution or connector subscription is configured.

Sources: [GSC discovery](https://developers.google.com/webmaster-tools/v1/sites/list),
[Search Analytics limits](https://developers.google.com/webmaster-tools/v1/searchanalytics/query),
[GA4 discovery](https://developers.google.com/analytics/devguides/config/admin/v1/rest/v1beta/accountSummaries/list),
[GA4 reports](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport).
For finding the existing account/property and granting the narrow Viewer role,
see [Google's account/property selector](https://support.google.com/analytics/answer/12813202)
and [property access management](https://support.google.com/analytics/answer/9305788).
