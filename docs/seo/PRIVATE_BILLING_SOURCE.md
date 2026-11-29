# Verified payment baseline — source identified, access still missing

November 29, 2026. No customer/payment records were queried or exported by this
investigation, and no charge, refund, sync, subscription or access change occurred.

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

The current browser receives the intentionally concealing **That page is not part
of MathNexa** response. Source preserves notFound for an unauthorized admin state;
authorized deployed availability/data quality has not been verified. No sign-in
attempt, admin bypass, customer browsing, database/service-role access or broad
Stripe credential was used to overcome it.

**Exact remaining owner input:** make an authorized live Stripe aggregate source
available, such as the existing Super Admin Subscriber funnel view or a private
aggregate export from the correct MathNexa live Stripe account. Keep it in the
approved private reporting folder/repository. Do not send a secret key or customer
rows, and do not put financial totals in this public repository.

The export/review should identify the reporting window and America/Chicago dates,
live/test environment, owner/test exclusions, unique first real paying accounts,
renewals, active paid subscriptions and refunds separately. Validate positive paid
invoices/provider settlement evidence and known coverage/read failures. Preserve
zero-dollar trials, complimentary/school-code access and refunds as distinct
categories. Exclude November 28 QA/test activity as appropriate; do not manufacture
a pre-instrumentation conversion history or attribute payments to clicks/sessions.

The existing Google reader must not gain Stripe, billing administration,
website-editing or user-management access. A future unattended aggregate billing
connection needs its own minimal read-only source/output review; this document
does not activate one or authorize any paid service. Until then, paid metrics
remain **unavailable**, never inferred as zero from the working Google pipeline.
