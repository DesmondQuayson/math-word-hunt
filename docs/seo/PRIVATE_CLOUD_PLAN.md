# Private reporting cloud proposal — not activated

November 28, 2026. The public SEO workflow remains the **single active scheduler**.
This plan does not create a repository, grant access, attach billing or run a new
host. Local OAuth and Windows encryption are not devices-off reporting.

## Resource and cost discovery

The authorized GitHub identity is the public repository owner. A bounded listing
of visible private owned repositories found none named for MathNexa, SEO or
reporting. No unrelated private repository was opened or reused. The CLI account
plan field was unavailable and billing-usage endpoint returned HTTP 404. A later
authorized browser read of the correct owner's billing view succeeded: existing
compute/storage headroom covers the proposed bounded worker. Financial balances
and subscription details stay private. Existing budgets were inspected and left
unchanged. No suitable private repository has been designated.

The already approved MathNexa SEO Google Cloud project has the reporting APIs
enabled without attached billing. ShowMe Math Lab and production hosting remain
unchanged. Do not enable Cloud Run, paid secret/storage services or attach billing
to overcome a missing permission.

GitHub's current [included usage table](https://docs.github.com/en/billing/reference/product-usage-included)
lists $12/month compute and 500 MB storage for Free, and $18/1 GB for Pro.
Private jobs share the account allowance with other eligible usage. The existing
allowance headroom is now verified privately, but an enforced **zero additional
spend** control for the proposed private repository is not yet established.
Standard public runners remain free independently; private runners are different.

Proposed private budget: one standard Linux 2-core job per weekly dispatch,
five-minute timeout, no more than five normal runs per month; no paid AI, larger
runner, artifact upload or package cache. At the [published $0.006/minute rate](https://docs.github.com/en/billing/reference/actions-runner-pricing),
25 job minutes represent **$0.15/month gross compute**, before included allowance,
rounding/startup effects or separately approved reruns. This is a planning estimate,
not a verified account charge or hard account spending cap. Limit each private
report bundle to 2 MB and persist it on a restricted **report branch in the new
private repository**, not in Actions artifacts, caches, LFS, Packages or paid
object storage. [Ordinary private repositories](https://docs.github.com/en/get-started/learning-about-github/githubs-plans) are included in the existing plan;
respect [repository/file-size guidance](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github) and monitor report-history growth. This
removes the proposed metered artifact-storage dependency. Future zero additional
compute cost still requires the repository-specific hard stop.

**Activation condition:** verify eligible remaining allowance and an enforceable
stop-on-budget control that prevents additional charges, or present the exact
additional cost/limit for owner approval. Do not silently raise any existing limit.

## Proposed execution and credential design

1. Owner designates a suitable private repository, or reviews creation of a
   dedicated `mathnexa-private-reports` repository. Only authorized reporting
   maintainers should have access. Do not place private reports or Google secrets
   in the public source repository, Actions logs, summaries or artifacts.
2. Keep Monday 07:00 America/Chicago on the existing public workflow. After a
   guarded successful public run, dispatch a fixed private workflow once. The
   private worker has **no cron**. Review any cross-repository dispatch credential
   and its Actions permissions separately; the public GITHUB_TOKEN cannot simply
   be assumed to access another repository. No Google credential is passed as a
   dispatch input. Enforce concurrency and idempotency for the schedule/run ID.
3. Prefer a reviewed **keyless** Google Workload Identity Federation proposal in
   the existing reporting project over copying desktop credentials to the cloud.
   Bind trust to the exact approved private repository/owner IDs, main ref and
   workflow identity. A dedicated reporting service identity would need narrowly
   approved GSC property access and GA4 Viewer access; no project Editor/Owner,
   Ads access, billing role or downloadable service-account key is proposed.
   This is not configured or granted. Validate both APIs with that identity before
   treating it as usable. See [Google's GitHub/pipeline federation guidance](https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines)
   and [official short-lived token action](https://github.com/google-github-actions/auth).
4. If owner instead chooses OAuth refresh credentials, first resolve the External
   Testing seven-day expiry and publishing/verification requirements. Use the
   private host's secret facility with a deliberate authorized transfer; a Windows
   DPAPI file cannot be decrypted on an unrelated hosted runner. Never commit the
   client secret, refresh token or service key in either repository.
5. A private-only entrypoint must verify repository privacy and expected identity
   before credential access. Keep current public-CI rejection intact. Save bounded
   reports under RUNNER_TEMP outside every checkout, then persist them solely on
   the explicitly approved private report branch after a fresh privacy check.
   Use parent/CAS checks and scoped contents permission; no force-push, public
   report branch or credential commit. The public dispatch token must not have
   read access to those private contents. Do not relax the
   existing helper's CI guard merely by setting a public environment flag.

## Required proof before activation is claimed

Obtain the real owner grants first. Then verify the chosen private identity can
read the exact GSC property and GA4 stream, mint/refresh short-lived credentials
without a browser, complete a real hosted run, and retrieve its remotely saved
private report commit through authorized access. Test expired/revoked access and ensure
public output contains no private values. Public monitoring must continue if
private reporting fails; do not duplicate its schedule or invent zero results.

These are a concrete proposal and acceptance checks, **not an implemented private
cloud executor**. Current blockers: approval of the private host/new identity,
verified cost controls, and a reviewed durable identity/trust/permission grant.

Both local sources now have real API/refresh/private-persistence proof. GSC was
rechecked after Analytics. Neither local OAuth success nor Windows DPAPI creates
the proposed hosted identity. External Testing expiry remains for those local
credentials; a reviewed keyless cloud identity would be a separate grant.

## Concrete owner setup decision

The proposed next action is to prepare these named resources, **conditional on
zero additional charges**:

- Private repository `DesmondQuayson/mathnexa-private-reports`, initially with
  no recurring schedule and no additional collaborators.
- Dedicated `mathnexa-seo-reader` service identity in the existing **MathNexa SEO**
  project; no new Cloud project, billing attachment or service-account key.
- Read-only access to the existing MathNexa GSC property and GA4 Viewer access to
  the verified MathNexa Website property. Restrict cost/revenue metrics where
  supported. No Ads, payment, website-editing or user-management permission.
- Keyless trust limited to that private repository's verified immutable IDs,
  reviewed workflow and main ref; validate actual issuer claims and pin reviewed
  action sources before use. No organization-wide or wildcard trust.
- A **repository-specific $0 Actions overage budget with hard stop**, verified
  before a run and covering relevant compute/storage charges. Preserve existing
  account budgets. If the provider cannot enforce this, stop and report the exact
  cost/decision instead of running.

Only after those checks: bounded manual private proof, private remote report
retrieval and credential minting without a browser. Then review dispatch from the
existing Monday coordinator; the private worker adds no cron. No resource,
permission, budget or dispatcher in this proposal has been created or activated.
This decision adds a new private repository and persistent read-only identity;
it is separate from the completed personal OAuth consent.
