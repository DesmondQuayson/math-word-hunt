# Private read-only Google reporting

**Verified connection update:** Both GSC and Analytics have separate encrypted read-only tokens, live API reports and independent fresh-process refresh-only verification. Analytics account/property/stream/measurement, Chicago/USD and private file restrictions were checked. No further Google consent is needed. Historical GSC UI/API parity is verified; post-QA GA4 business sessions remain unavailable. [Private payment aggregates](PRIVATE_BILLING_SOURCE.md) are now separately dashboard-reconciled, without traffic attribution. Exclude November 28 QA. See [API verification](GOOGLE_API_VERIFICATION.md).

**November 29 cloud checkpoint:** the coordinated keyless chain is enabled and passed real APIs, private saving and independent retrieval/log checks. Its dispatch secret has verified minimal scopes and February 27, 2027 expiry; see [coordinated reporting](COORDINATED_REPORTING.md). It uses the existing approved billing link for free APIs, not desktop OAuth or an unbilled workaround. Local Testing expiry remains separate. No further Google/GitHub consent or repeat Stripe sign-in is needed; the bounded private payment capture is one-off and adds no cloud credential or schedule.

**Earlier setup/procedure notes below are historical where they describe absent grants, hosting or billing status.**

Checkpoint November 28, 2026. The owner completed Google agreements. The approved
MathNexa SEO project now shows Search Console, Analytics Data and Analytics Admin
APIs **Enabled**. No billing attachment or ShowMe project change was made.
The dedicated desktop client **MathNexa SEO Read-only Reports** was created.
Audience remains External / Testing and only the approved owner is a test user.
No property read permission or refresh grant is established merely by creating
this client or downloading its JSON. The unique matching Downloads file has now
been moved to private `google-client.json`, file permissions restricted and an
encrypted client copy recovery-verified. No prior destination existed or valid
credential was overwritten. No token or actual API report exists yet.

## Private runtime and preparation verified

`scripts/seo/google-oauth.mjs` uses the official `google-auth-library` **11.3.4**,
verified against npm's publisher/repository metadata before installation. The
installed package and its lockfile live in private `seo-private/tools`, outside
the application dependencies. Install scripts were disabled. The verified npm
package integrity is
`sha512-RaYCDoeYIIFTRgH8hesSxqLrmtC2l+DB3cSCS/SN1TPGjI2VpPdJmF3bfRLUn8VvP/4I2Af9fsktw2f9SvVSVg==`.

The owner's real local AppData `MathNexa/seo-private` is outside Git/OneDrive.
Windows ACL inheritance is disabled; only owner, SYSTEM and local administrators
have access. A real DPAPI canary round trip and private status-file persistence
passed using Node plus PowerShell 7 (`pwsh.exe`). Windows PowerShell 5 did not pass
the child-pipe canary, so this helper explicitly uses PowerShell 7. The local
`storage-check.json`, `baseline-preparation.json` and verified property selection
were saved privately; they are configuration/status, **not measured analytics**.

The OAuth helper binds only a random loopback port, uses PKCE S256 and a random
state, checks the callback host/path and single state/code, allows one successful
callback, and expires after 30 minutes. It requests **one source scope per grant**:
GSC `webmasters.readonly`, separately GA4 `analytics.readonly`. It refuses broader
returned scopes. OAuth codes/tokens/provider errors are not logged. The API helper
retains its fixed-endpoint, no-redirect, no-public-CI and outside-Git boundaries.

## Owner-only step and callback behavior

**Completed:** the owner downloaded the client JSON; local parsing found exactly
one matching project/client without printing file contents. The verified file
was moved from Downloads to **google-client.json** in the prepared private root.
The source was removed, destination ACLs restricted, and `google-client.dpapi`
created and recovery-compared without overwriting existing credentials. The
original credential dialog was then closed. No duplicate client/property or
further download is needed. The original JSON remains only in the requested
private folder; OAuth now reads the encrypted copy. Cleanup of the original can
follow successful encrypted recovery/grants; never delete unrelated credentials.

Then use the prepared source-specific consent tabs under the approved account.
Both reached Google's **hasn't verified this app** notice for the new personal
Testing app. No warning was bypassed and no consent was accepted by the agent;
owner control is required. Both were rechecked still waiting after the credential
move; neither access nor refresh tokens exists. These are reporting grants, not a tracking
publication or an Ads permission. The helper imports the client into a Windows
CurrentUser DPAPI envelope and stores each source's tokens separately as DPAPI
files. The original private JSON needs secure cleanup after encrypted recovery
is confirmed; do not delete unrelated downloaded credentials.

After a successful callback the helper creates a **fresh** auth client with only
the refresh token. It makes a real refresh exchange, validates returned scopes,
performs actual read-only API requests and saves results privately. It prints only
bounded status codes. This design is prepared, not proof that those requests or
refreshes have run before owner consent.

GSC verifies actual domain-property access and obtains conservative 28/28 and 7/7
final-data Web comparisons ending November 24, matching the earlier UI reference.
This date is not claimed to be the latest available; inspect freshness and cross-
check the final source/UI after authorization before updating the baseline.
GA4 rechecks the selected property, Chicago/USD and matching web stream, then
tests Data API access on a pre-instrumentation date. That diagnostic response is
**not** a zero business baseline. No revenue or customer dimensions are requested.

Reproduction, using absolute private paths and the non-secret client identifier
from the authorized console (do not copy actual values into public docs):

```text
node scripts/seo/google-oauth.mjs --mode storage-check --private ABSOLUTE_PRIVATE_ROOT
node scripts/seo/google-oauth.mjs --mode authorize --source gsc --client-id PRIVATE_CLIENT_IDENTIFIER --private ABSOLUTE_PRIVATE_ROOT
node scripts/seo/google-oauth.mjs --mode authorize --source ga4 --client-id PRIVATE_CLIENT_IDENTIFIER --private ABSOLUTE_PRIVATE_ROOT
node scripts/seo/google-oauth.mjs --mode verify --source gsc --private ABSOLUTE_PRIVATE_ROOT
node scripts/seo/google-oauth.mjs --mode verify --source ga4 --private ABSOLUTE_PRIVATE_ROOT
```

## Business baseline and unattended boundary

Exclude **all November 28 QA**. No complete post-QA Chicago day exists at this
checkpoint. First eligible day: November 29, subject to processing verification.
First seven-day window ends December 5; first 28-day window ends December 26.
The baseline helper now marks any GA4 comparison window starting before November
29 unavailable, instead of requesting pre-instrumentation/QA history as business
data. Record/exclude any later QA interval too.

GSC clicks are search-result interactions (Pacific reporting dates). GA4 sessions
use the property timezone and consent-limited public tracking. Confirmed paid
subscriptions require an authoritative private aggregate billing source; none is
connected to this reporting tool. Pageviews, first_visit or session_start are not
payments. Current GA4 business sessions and verified payment counts remain
**unavailable**, never fabricated zeros.

Even a successful refresh-only exchange proves only noninteractive credential
refresh on this authorized Windows host. It does not prove a wall-clock-expired
access token was encountered, a seven-day grant survived, or hosted execution.
External Testing refresh tokens generally expire after seven days for these
scopes. Publish-status/verification and private hosted credential/output storage
remain unresolved. DPAPI ciphertext is tied to this Windows user/host; do not
upload it and assume another host can decrypt it. No second scheduler, public
analytics artifact or paid hosting/AI service has been enabled.

Sources: [official Google auth library](https://github.com/googleapis/google-auth-library-nodejs),
[desktop OAuth and PKCE](https://developers.google.com/identity/protocols/oauth2/native-app),
[refresh-token expiry](https://developers.google.com/identity/protocols/oauth2#expiration).
