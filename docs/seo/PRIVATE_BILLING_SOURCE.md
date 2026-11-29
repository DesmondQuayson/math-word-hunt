# Private payment baseline — dashboard reconciliation verified

## Current checkpoint: owner sign-in complete

The owner returned the signed-in Stripe dashboard. Its account identifier matched
the private baseline and its context explicitly reported **live mode**. Read-only
dashboard views and bounded Workbench event reads now verify the declared seven-/
28-day outcome windows. The exact successful-payment set and total amounts matched
the readable positive paid InvoicePayment ledger. No private figures are published.

The currently-Failed view and historical attempts are different measures. Dated
failure/recovery linkage and invoice/charge sequence deduplication were verified;
invoice and charge counts are **not added**. Actual outcomes stay private.
Production owner/admin/reserved-test exclusions were reapplied without retaining
identifiers. Refund full/partial/pending/needs-response states, the prior failure
window and dated failed-refund events were checked. Lifetime attempt history,
unknown nonreserved QA, bank settlement, fees and SEO attribution remain limited.

Reconciled private JSON/Markdown and scrubbed aggregate evidence were remotely
saved, retrieved in a fresh process, reopened and hash-compared. The source
snapshot and dashboard timestamps are distinct, not an atomic Stripe/database
snapshot. The original partial report remains dated history. No customer/card
data, credentials, raw events or record-level hashes were retained in the final
aggregate report. **No further owner action is needed for this bounded baseline.**

The eight financial classification checks remain applicable; live linkage,
exclusion, amount-set and duplicate-sequence invariants also passed. No billing,
customer, payment, refund, webhook, permission, tracking or access setting changed.
The private credential guard was checked with a fake malformed value: it rejects
without printing that value or making a network request.

## Earlier API capture and preserved boundaries

November 29, 2026. The owner authorized read-only inspection of the correct
MathNexa live Stripe account. A partial aggregate baseline is now saved privately
and independently retrieved from the approved private repository. No figures,
customer records, account identifiers or credentials belong in this public file.

## Existing access reused and verified

No Stripe CLI is available on PATH; the conventional inspected profile contained
telemetry, not usable login configuration. The established encrypted application
vault already has a restricted live key in its read-only slot. It was used only
in a short-lived process, never displayed or copied to a file. The full live
secret key was not used. Fixed GET-only requests enforce the operation boundary;
this is not a full audit of every permission on the preexisting key.

Live subscriptions, invoices and InvoicePayment requests returned 200 with
complete bounded pagination. Existing production application customer mappings,
owner/admin/reserved-test exclusions and the release fingerprint were verified.
Subscription MathNexa account metadata matched those production customer mappings
with no mismatch. This establishes the live MathNexa connection independently of
a dashboard label or key prefix alone.

Account/catalog, Charges, Refunds and PaymentIntent detail reads returned **403**.
Those restrictions were preserved. No new key, role, subscription, customer,
payment, refund, webhook, billing setting or database change was made.

## Existing application source and its limits

Committed application source identifies a **Subscriber funnel** section at the
existing protected `/admin?section=funnel` view. Its read-only GET period form and
UI distinguish live Stripe from test mode, exclude owner/reserved test accounts,
and mark missing metrics as not recorded. The pure counting model distinguishes
above-zero invoices, account-first real payments, renewals and completed refunds.
An active entitlement, zero-dollar trial invoice or GA4 pageview is not itself
verified payment. Source references:

- `apps/platform-web/app/admin/page.tsx`
- `apps/platform-web/components/admin/admin-subscriber-funnel.tsx`
- `apps/platform-web/lib/admin/subscriber-funnel-model.ts`

The earlier Admin browser received the intentionally concealing not-found;
authorized deployed dashboard availability remains unverified. Later application
service access was reused only for the existing reader's minimal mapping and
exclusion reads, not to bypass a browser gate or change a record. It was not
transferred to the cloud worker. Anonymous school-code users remain unrecorded,
not zero; configured codes, launches and organizations are not unique people.

## Private categories, dates and persistence

Private JSON/Markdown distinguish subscription objects from unique application
accounts, with one primary category per account and explicit precedence:

- Genuine current paid requires a positive paid live invoice, fully covering paid
  live InvoicePayment allocations referencing PaymentIntents, and a current invoice
  line period. Active status alone is insufficient. Historic payers are separate.
- Paid-through scheduled cancellation is separate while a paid period remains.
- Stripe trialing, past-due/unpaid, incomplete, canceled/expired, active without
  payment evidence and other states are separate exclusive categories.
- The initial API capture marked refunds and failure history unavailable. The
  owner dashboard later filled the declared outcome windows as recorded above.
  Lifetime failed attempts, fees and bank settlement remain unavailable. Open
  attempted invoices are a narrower invoice-state measure.
- Owner/current-admin, reserved-test and unmapped records are excluded separately.
  Unknown nonreserved QA identities remain a limitation. Application trial
  redemption timestamps are separate from Stripe trialing or current access.

Stripe defines a paid InvoicePayment as complete and credited to its invoice:
[status reference](https://docs.stripe.com/api/invoice-payment/list),
[amount/reference fields](https://docs.stripe.com/api/invoice-payment/object).
An invoice can be marked paid out of band without a charge, so invoice status
alone is rejected: [Stripe payment parameter](https://docs.stripe.com/api/invoices/pay).
Recorded successful payment does not establish net-of-refund receipts or bank settlement.

Dated current/prior seven- and 28-day payment references conservatively end
November 27 to exclude November 28 QA. The current subscription snapshot is
separately dated and can use genuine historical payment evidence. These
pre-GA4 payment windows establish no SEO attribution. Missing data is not zero.

Eight classification checks and live category reconciliation invariants passed.
Raw customer rows, email and card details were not saved. Private files inherit
only owner/SYSTEM/admin access outside Git and OneDrive. Aggregate reports,
evidence gaps and credential-free tools were saved on the approved private
`reports` branch at `4c45086864323ff71e298f1ab01e42caca625fb2`, independently
retrieved, hashed, reopened and compared. No public report, Actions artifact/cache,
credential upload, workflow change or new Actions run was involved.

## Completed owner step and remaining limits

Stripe sign-in and account/live verification are complete. The existing restricted
API key still denies its original resource reads; those permissions were not
expanded. No new key/export/consent is needed for the verified dated baseline.
Future updates must recheck source timestamps and scope rather than treating this
one-off capture as a live billing integration. No secrets in chat.

The existing Google reader must not gain Stripe, billing administration,
website-editing or user-management access. A future unattended aggregate billing
connection needs its own minimal read-only source/output review. This capture is
one-off, not a recurring billing integration. The existing one-scheduler keyless
Google pipeline and $0 Actions stopping budget remain unchanged; no production
application secret was uploaded. The baseline is bounded to declared dates and
known exclusions; unrecorded access-code users and unsupported measures stay unavailable.
