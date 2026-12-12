# Next eligible weekly cycle — grade scope and ShowMe relationship

Prepared November 29, 2026. **Deferred queue for the Chicago week starting
November 30; no application change or publication approval.** The initial
allowance stays exhausted at 3/3. These are the only two requested candidates
for that future cycle, not two additional slots alongside automatic findings.
Before activation, read the latest remote ledger; register only available slots
in `config.json`, using actual activation timestamps. If the scheduled audit has
already consumed capacity, reconcile existing proposals or defer these. Closing
another proposal does not refund a slot. Keep the Ads CSP draft separately held.

**December 11 update:** Online Math Prep now covers Grades 1–12. ShowMe v1.2.29
(production 2026-12-11, 233 high-school skills: Grade 9 Algebra I, Grade 10
Geometry, Grade 11 Algebra II, Grade 12 Precalculus and Trigonometry) and MathNexa
v1.2.72 (homepage Grade 9–12 buttons, "Grades 1–12" wording) are live. The
automated publishing check (`scripts/seo/publish/apply.mjs`) now accepts only
"Grades 1–12" for Online Math Prep and refuses the old "Grades 1–8". Missouri
MAP-style practice stays Grades 3–8. Earlier sections below are dated records.

## Verified production facts

| Fact | Evidence and limits |
| --- | --- |
| Online Math Prep served Grades 1–8 (Nov 29; Grades 1–12 since Dec 11, see the update above) | November 29 owner-authorized read-only review: production alias matches certified ShowMe v1.2.28; frozen artifact digest and five open build fingerprints match. All eight deployed grade pages return authorized HTTP 200 and match the certified bytes; the runtime release registry activates Grades 1–8 with published skills. Anonymous root/grade checks remain 401/noindex. Private proof: `PRODUCTION_GRADE_AVAILABILITY_2026-11-29.json`. This is availability evidence, not a new full correctness/customer-session audit. |
| Grade ranges have different scopes | [Current positioning source](../../apps/platform-web/lib/seo/platform-positioning.ts) and [v1.2.66 release record](../releases/mathnexa-v1.2.66-release-record.md): Online Math Prep was Grades 1–8 (now Grades 1–12); MAP-style practice is Grades 3–8. Individual games and PDF catalogs have their own coverage. Unreleased grade-expansion work and a designed future range do not establish live availability. |
| ShowMe is part of MathNexa's product/access path | [Access design](../showme-access-gate.md) and [v1.2.52 release record](../releases/mathnexa-v1.2.52-release-record.md): MathNexa's `/map-prep` and `/worksheets` entries check access before opening the ShowMe learning app at `showme.mathnexa.com`. Current production/gate evidence confirms this deployed host. No paid page needs to become crawlable. |

Current public HTML was checked November 29 and already describes Online Math
Prep as Grades 1–8. Do not globally replace “3–8,” rewrite correct metadata or
claim the accepted GEO sample proves a website error. The proposals clarify
resource scope and identity on existing canonical pages.

## Deferred candidate 1 — clarify grade scope

Planned ID: `proposal:manual:grade-range-scope`; finding ID:
`manual:grade-range-scope`. Primary target: `/about#about-included`.
Supporting target: `/online-math-prep#prep-grades`. Priority P2.

Exact proposed edits:

- After the resource list on `/about`, add: **“Grade availability varies by
  resource. Online Math Prep currently covers Grades 1–12. For Homework PDFs and
  Quiz PDFs, use each catalog to see the grades and topics currently published.”**
  Link the two PDF names to `/homework-pdfs` and `/quiz-pdfs`.
- On `/online-math-prep`, replace the first paragraph under “Grades 1 to 12” with:
  **“Online Math Prep currently covers Grades 1–12. Each grade includes lessons,
  guided and independent practice, quick checks and reviews.”**
- Preserve the existing MAP-style Grades 3–8 note, non-affiliation language,
  owner-approved headings, homepage/SEO descriptions, game-specific bands and
  dynamic PDF catalog facts. Do not hardcode current PDF inventory into prose.

Expected benefit: make each range's meaning explicit for parents, teachers and
answer extraction. No ranking/citation/subscription lift is predicted. If the
implementation review finds the existing copy sufficient, retain it; this brief
does not require cosmetic edits merely to influence an AI answer.

## Deferred candidate 2 — explain the product relationship

Planned ID: `proposal:manual:showme-relationship`; finding ID:
`manual:showme-relationship`. Primary target:
`/online-math-prep#prep-showme`; supporting target: `/about#about-included`.
Priority P2.

Add a semantic section to the existing Online Math Prep page:

> **How MathNexa and ShowMe Math connect**
>
> ShowMe Math is MathNexa’s learning app for Online Math Prep and the Worksheet
> Generator. MathNexa provides accounts and subscriptions; valid school
> authorization is an alternative access route.
>
> The app runs at showme.mathnexa.com. Choose Open Online Math Prep to enter
> through MathNexa with an eligible trial, subscription or valid school authorization.

Use `prep-showme` as its stable heading ID. Keep the hostname as text, with the
existing Open Online Math Prep action still targeting `/map-prep`; do not add a
direct paid-app or lesson link. Add this short linked sentence beside the Online
Math Prep entry on `/about`: **“ShowMe Math is the learning app used for Online
Math Prep and the Worksheet Generator. How MathNexa and ShowMe connect.”**
Link only the final sentence to `/online-math-prep#prep-showme`.

Expected benefit: give a factual public identity reference and clear entry route
without changing the protected product. No claim about unrelated similarly named
services, legal partnerships or guaranteed AI recognition.

## Validation, measurement and release gates

1. Recheck active production availability before implementing/publishing grade
   claims. If deployment/catalog changes, revise or hold the copy. Verify the
   proposed relationship wording against current access/product source.
2. Check rendered text, heading/anchor uniqueness, canonicals and the three public
   links above. Assert resource-specific grade scopes; retain MAP disclaimer,
   dynamic catalogs, commercial policy, Ads, consent and eight-page GA4 scope.
3. Run affected public-page/copy tests, lint, typecheck and build. Review a
   protected preview at 375 and 1280 px and exercise the About anchor link and
   existing entry action. Confirm anonymous protected-route redirects and ShowMe
   401/noindex. Retain staging/QA isolation and prefer HTML-only live copy checks
   to avoid polluting business reporting. Do not redeem codes, create trials or
   execute checkout to validate copy.
4. Show the actual diff, preview and results, then request the standing owner
   production-release review. Use the established validated candidate/probe/
   promotion process only after approval. Roll back only the reviewed content
   commit/deployment; no entitlement, crawler, GTM or billing change is part of it.

Success means accurate live claims and preserved behavior first. After recrawl,
review comparable complete GSC seven-/28-day windows and eligible post-QA GA4
sessions separately. Keep the accepted November GEO baseline intact, including
unknown citations. At the next monthly sample, capture answer text, settings,
all available cards/URLs and private fingerprints **before** leaving each fresh
chat. Do not rerun the twelve questions now, infer full paths from domains, or
treat mentions/citations as referrals or payments.

## Exact next resume point

- **November 30 after the 07:00 America/Chicago event:** run the private read-only
  `verify-first-scheduled-delivery.mjs` helper (preserved with the private evidence).
  Verify the actual `schedule` trigger, both public jobs, immutable public report,
  matching private child/provenance and independently retrieved private report.
  Review public logs for accidental private output before completing delivery review.
  A manual run or green parent alone is insufficient; if delayed/missing, retain
  pending status and investigate without changing the scheduler or $0 stop.
- Reconcile that run's proposal ledger, then activate at most the available
  capacity from the two deferred candidates above. No additional CSP/content
  proposal may be stacked beyond the same weekly maximum of two.
- **December 2 earliest, subject to processing:** retrieve only complete eligible
  GA4 business dates starting November 29, excluding all November 28 QA. Label
  partial history; complete comparison pairs require both periods. Keep GSC
  Pacific dates separate from Chicago GA4/payment dates. Stripe remains a dated
  reconciled baseline, not a refreshed source or SEO-attributed revenue.

No new owner action is needed to prepare this brief. Website publication and any
recipient-specific outreach retain their separate approval requirements. This
document and the verifier add no recurring executor or paid execution.
