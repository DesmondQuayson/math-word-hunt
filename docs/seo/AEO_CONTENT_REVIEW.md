# Initial improvement 3 — public homework guidance

Status: PR #49 merged and manually released on 2026-11-28. Live page verified
at mobile and desktop widths; search and business effects remain unmeasured.
Target: https://mathnexa.com/homework-pdfs#practice-example
Evidence date: 2026-11-27. Existing live page is HTTP 200 with metadata and
canonical intact; source contains product features and a live catalog summary,
but no worked example or explanation of how to use a homework activity.
An authenticated Search Console UI baseline was later reviewed privately;
it predates this released change and is not evidence of its effect. No
ranking or conversion improvement is claimed.

Hypothesis: an answer-first practice routine and original worked example make
this existing canonical page more useful to parents and easier to cite. This
is a content-quality hypothesis, not a predicted ranking or subscription lift.
Priority: medium. Review after release plus a complete 28-day observation window.

The change adds two semantic sections, a durable anchor, three practice items
and expandable answer reasoning. It preserves dynamic catalog facts, metadata,
access CTA, prices, trial copy and all subscription/school gates. No paid lesson
is reproduced. No additional FAQ schema, llms.txt or claimed educator endorsement.
The two earlier access investigations remain counted in the initial cap; this
is the third and final initial website proposal. Future proposals use the shared
maximum of two per Chicago week after this initial review is completed.

## Public resource copy for editorial review

Choose one topic your child is working on. Ask them to explain an example, try
a related problem independently, and check the reasoning together. Return to a
drawing or a simpler example if needed.

3/4 − 1/8 = 5/8. Fractions must refer to the same whole. Draw a rectangle with
eight equal parts; shade six to show 3/4 = 6/8. Cross out one shaded eighth.
Five eighths remain. Check: 5/8 + 1/8 = 6/8 = 3/4. The denominator stays 8
because the size of each part has not changed.

Practice: 1/2 + 1/4 = 3/4; 5/6 − 1/3 = 1/2; 7/8 − 1/4 = 5/8.
The page includes the equivalent-fraction steps for all three answers.
Arithmetic was independently checked with exact rational arithmetic. No grade
alignment, empirical learning effect, search volume or tested classroom outcome
is claimed. Upstream claim-gap lint is supplementary and is not a math verifier.

Validation: production build, workspace typecheck, targeted ESLint and 50 existing
public-page/metadata/catalog tests pass after restoring the existing npm lockfile.
No dependency or lockfile change. PageSpeed mobile returned HTTP 429; no score.
The local production-mode browser smoke could not reach the page because the
app correctly returned 503 with backend credentials disabled. The later
configured Vercel staging deployment was Ready with a passing PR check.
The first reviewed preview was
`https://mathnexa-platform-staging-oi6whnk8r-bright-path-ed-tech.vercel.app/homework-pdfs`
at deployment `dpl_5FfbCqLpg5SkGR3JKKVe31xtcHS6`. Authorized `vercel curl` returned HTTP 200
and rendered HTML containing both new sections, the stable anchor, answer
disclosure, canonical marker and existing subscription destination. A separate
unauthenticated request returned 302 to Vercel SSO with `X-Robots-Tag: noindex`;
staging protection remains active. After owner sign-in, browser review at
1280 × 900 and 375 × 812 found no horizontal overflow. The answer disclosure
opened and showed all three explanations. Canonical remained
`https://mathnexa.com/homework-pdfs` and `#practice-example` existed. The
header trial link led to `/sign-up?next=/subscription`; anonymous `/homework`
and `/subscription` requests led to `/access?next=...`, retaining the access
code and account choices. No signup, checkout, code redemption or payment was
performed. The staged signup page displays a separate existing confirmation-
delivery verification warning; this proposal does not change that workflow.
After synchronizing with current main, final protected staging deployment
`dpl_HHzgXSVcmG6W2WvooT2URqkhA2M3` passed PR checks and the same
mobile/desktop, answer, trial-link and paid-gate reviews. The owner approved
release. PR #49 merged at `765047f`; the non-aliased production candidate
`dpl_2HX4ZnQ3N1qksrnr2Kgcqhoq2VGZ` had the same source tree and passed
seven candidate probe groups before promotion. The live pipeline passed
21/21 groups, including access and webhook checks. Live
`https://mathnexa.com/homework-pdfs#practice-example` shows the new practice
and production catalog; 375 and 1280 px browser views had no horizontal
overflow, and the canonical and homework/trial links were correct. Older
Lighthouse results in MOBILE_DIAGNOSTIC.md predate this release and are not its
performance result.

## Other existing pages inspected

- `/online-math-prep`: already has public Grades 1–8 positioning and a unit-rate
  worked example. Keep it as ShowMe's marketing entry point, not the gated app.
- `/math-games`: public collection/entry descriptions; paid game access remains
  separate. Do not describe all games as free.
- `/quiz-pdfs`: live catalog-driven grades/topics; do not fabricate availability
  or assert universal answer-key coverage.
- `/about`, `/help`, `/math-games/math-tug-of-war`, `/`: included in the public metadata audit.
  Passing the implemented checks is not a complete technical/indexing audit.

No second content proposal is queued until the initial cap and owner review
are reconciled. Recheck indexing and comparable complete reporting windows
after recrawl. Rollback only this page's added sections if a concrete problem
appears.

## November 29 follow-up — preserve the released proposal

The shared November 23 Chicago-cycle ledger remains 3/3; closing the access
investigations does not refund slots. No fourth initial website proposal or new
staging candidate is prepared. A fresh private GSC source/page/query analysis
now ends at the verified November 27 complete cutoff; that is before this
resource's release and cannot measure its effect. The existing public game page
already explains free-account access, modes, rules and skill ranges, so do not
duplicate those facts as a supposed new improvement. Use the private analysis
when the next weekly cycle opens November 30 (maximum two combined proposals),
then prepare a justified exact diff, protected staging checks and manual
production review. The prior released example checks above remain valid.
