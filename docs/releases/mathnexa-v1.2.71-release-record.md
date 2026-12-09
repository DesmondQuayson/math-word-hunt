# MathNexa v1.2.71 — where Online Math Prep opens (owner-reviewed copy)

Released 2026-12-09 02:08 UTC (2026-12-08, 8:08 PM America/Chicago) under explicit owner approval ("Yes, release
v1.2.71"), after the owner reviewed the held 2026-12-07 AI draft ("Reject 1, edit 2") and the change was checked on
a staging preview. Staging and production were built from the same commit.

What changed (`cbe4a10`): `/online-math-prep` has one new short section after "Worksheet Generator":

> **Where Online Math Prep opens**
> Online Math Prep and the Worksheet Generator open in MathNexa’s own learning app at showme.mathnexa.com once
> MathNexa confirms your access.

- It is the edited second paragraph of the 2026-12-07 draft: the sentence about a state nickname was removed, and the
  app is named by its address because the name "ShowMe Math" appears nowhere on mathnexa.com and was not confirmed.
  The same fact is on the Privacy page (Online Math Prep access).
- The address is plain text, never a link: the learning app answers only after MathNexa confirms access.
- The rejected first paragraph (grade scope for `/about`) is not included. The heading wording is the implementer's.
- The private review queue records the decision (`ai-growth-state` `df96bb5`); AI drafting stays halted.
- Implemented by hand, not through `ai/implement.mjs`, which can only insert the full unedited draft.

Since the previous production build (`528d9eb`), the only application changes are this page and its test. The other
commits in that range (`docs/seo`, `scripts/seo`, `.github/workflows`) do not run on the website.

These areas are unchanged: every other page, sign-up, sign-in, the trial and its eligibility, pricing, Checkout,
billing, entitlements, emails, Super Admin, the Google tag and GA4, Web Analytics (still off), Stripe, Google Ads,
migrations and environment variables.

| | |
| --- | --- |
| Version | `v1.2.71`. Production was built from `cbe4a10` (`cbe4a106293805e535ab486e9d97d75cb357de05`). `/api/health` reports build `cbe4a10…`, payments `live`. |
| Tag | Annotated tag `v1.2.71` points at `cbe4a10`, the production build. |
| Branch | `content/online-math-prep-app-location` from `main` `876dc75`: `cbe4a10`, then this record. |
| Merge | `main` was still `876dc75`, so origin `main` was fast-forwarded to this record, with no merge commit and no force. |
| Certified runtime | `cbe4a10`, from the clean worktree `C:/GitHub/mathnexa-showme-note` (own `npm ci`). |
| Staging | Preview `https://mathnexa-platform-staging-7e5lv1fco-bright-path-ed-tech.vercel.app` (`dpl_3AJ3LD45v1EC6rfEQmJULE6p9vFD`), built from `cbe4a10`; page check 21/21 at 1366, 390 and 320 px. |
| Production candidate | `dpl_9jtoFAaedbRDHDA6NsCoidRFq1i6` (`https://mathnexa-platform-production-qml0yi97r-bright-path-ed-tech.vercel.app`), built from `cbe4a10` with `--prod --skip-domain`. |
| Production runtime | `dpl_9jtoFAaedbRDHDA6NsCoidRFq1i6`, promoted 2026-12-09 02:08 UTC. |
| Rollback runtime | `dpl_9jdJHv9ENyrHs9K3t98TNCj86CDf` (GA4 release, build `528d9eb`), retained and Ready: `npx vercel@59 promote dpl_9jdJHv9ENyrHs9K3t98TNCj86CDf --scope bright-path-ed-tech`. |
| Migration / environment | None / unchanged. |
| Dependencies | Unchanged (Next.js 16.4.5, sharp 0.35.5). |

## Release gates (local, same worktree)

- Typecheck, lint (0 errors), build; unit: platform-core 245/245, platform-web 1,982 + 1 skipped (the page test pins
  the exact sentence, that the section has no link, its position, and that "ShowMe Math" appears nowhere).
- Security baseline 414/414 and 47 Node tests; SEO script tests 77/77.
- Not run: the phase 9 browser suite, because Docker Desktop (local Supabase) was not running. The staging and live
  page checks below cover the changed page at three widths.

## Production

- Pipeline `run-nextjs-hotfix-production.mjs` (RELEASE_CERTIFIED_RUNTIME=cbe4a10,
  RELEASE_ROLLBACK_DEPLOYMENT=dpl_9jdJHv9ENyrHs9K3t98TNCj86CDf, RELEASE_PURPOSE=v1.2.71-online-math-prep-app-location):
  preflight PASS; probe-live before 22/22; deploy-preview PASS; probe-preview 7/7; promote PASS; probe-live after
  22/22.
- Live, signed out, nothing submitted: page check 21/21 on `https://mathnexa.com/online-math-prep` at 1366, 390 and
  320 px (exact sentence, no link, after Worksheet Generator and before the independent-product notice, no sideways
  scroll, no page errors); `/api/health` build `cbe4a10`, payments live; `/`, `/online-math-prep`, `/about`,
  `/pricing`, `/sign-up`, `/sign-in`, `/math-games`, `/homework-pdfs`, `/quiz-pdfs`, `/privacy`, `/access` and
  `/admin/sign-in` 200, `/admin` 404, ShowMe 401, Authorize Code form present, Web Analytics not mounted; 0 responses
  with 5xx and 0 error-level log entries after promotion; Google Ads conversion file 200; live records unchanged
  (6 subscriptions: 4 active, 1 canceled, 1 past due; 6 entitlements; 18 consent acceptances; 12 Checkout bindings;
  8 conversion events; 59 accounts; 1 admin).
