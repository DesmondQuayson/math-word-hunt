# Direct Google access and private baseline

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
Tag Manager's account list was also empty for it. Repository source loads the
Ads GTM container, not a verified GA4 measurement ID. A separate connected
Google identity exists, but its Analytics access has not been tested. These
findings do **not** prove that a GA4 property does not exist under another
account. The current Analytics browser account switcher offers only the
signed-in identity that sees onboarding, so checking an existing owner account
requires an owner sign-in. GSC counts and URL-level export data remain outside
this public file.

After the owner's November 28 sign-in handoff, Analytics still showed the
"Start measuring" onboarding screen for the same sole browser identity.
Tag Manager still listed no account. A fresh live `/homework-pdfs` DOM inspection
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

First identify the **existing** MathNexa GA4 account and property under its
actual owner identity. Do not create an Analytics account, property, data stream,
tag, or new OAuth client merely because the currently signed-in identity sees
the setup screen. The smallest owner step is to sign into Analytics in the
handoff browser with the identity that already owns the MathNexa property, or
ask that property's administrator to grant the GSC identity property-level
**Viewer** access. The owner or administrator should also grant GTM container
**Viewer** access if the published container configuration needs an authorized
UI review. Then inspect the existing Analytics account/property selector,
Property details for the numeric ID, and Data streams for the web stream and
`mathnexa.com` hostname. Viewer supports reading reports and settings. A
private GSC-only API grant can use `webmasters.readonly` now. Add
`analytics.readonly` only after the existing GA4 property and account are
verified. The full read-only OAuth scope set is:

```text
https://www.googleapis.com/auth/webmasters.readonly
https://www.googleapis.com/auth/analytics.readonly
```

Use the Search Console API, Analytics Admin API and Analytics Data API. Obtain
the token through an authorized OAuth client/credential manager, never chat or
repository files. Supply it privately as `GOOGLE_OAUTH_ACCESS_TOKEN`. The helper
does not create accounts, request wider scopes, rotate credentials or enable APIs.
Enable the relevant APIs in the existing authorized Google project if they are
disabled; that setup requires the project owner. Do not purchase a connector.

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
verified MathNexa GSC property. Configure the consent screen and client in
Google Auth Platform, and enable the Search Console API if disabled. Request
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
