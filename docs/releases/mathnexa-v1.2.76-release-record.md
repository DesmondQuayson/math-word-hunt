# MathNexa v1.2.76 — live-room lookup budget (F-4) and confirmation email ledger (B4)

Released 2026-12-13 00:52 UTC after the owner approved the staging migration ("Yes, staging migration") and then
production ("Yes, production"). Completes the two findings held back from v1.2.75 because they needed migrations.

## What changed

1. **Live-room code lookups spend the join failure budget (F-4).** `/join?code=` and the Math Bingo Live, Math Race
   Champions and Polygon Showdown play routes look up a room code through `public.live_room_lookup`, a
   service-role-only security definer function. A network (server-side HMAC of its address bucket) with 40 failed
   code entries inside 10 minutes is refused; `/join` counts its misses, the play routes do not (their join
   functions already count the same miss). Before this, which screen `/join` returned revealed whether a six-digit
   code was a live room without counting anything.
2. **Confirmation email is sent once per subscription, durably (B4).** `public.billing_confirmation_emails` (RLS
   forced; service role select, insert, delete only) holds one claim per Stripe environment and subscription,
   inserted just before the send. A late webhook retry or a second trigger after Resend's 24-hour idempotency window
   can no longer send a second email. A send the provider refuses outright releases the claim; if the ledger cannot
   be reached the send falls back to the Resend key as before.

Unchanged: prices, trial, Checkout terms, entitlement policy, access codes, subscriber records, email wording,
environment variables, dependencies.

## Migrations (production, applied before the app deploy)

| Migration | Applied (UTC) | Result |
| --- | --- | --- |
| `20261212100000_live_room_lookup_failure_budget` | 2026-12-13 00:44:46–00:45:04 | Dry run listed only this file; history +1, other history unchanged, catalog unchanged; function security definer, empty search path, no anon/authenticated execute, service role execute, existing router still granted |
| `20261212110000_subscription_confirmation_email_ledger` | 2026-12-13 00:45:14–00:45:30 | Dry run listed only this file; history +1, other history unchanged; RLS enabled and forced, no browser privileges, service select/insert/delete, no update, 0 rows |

Both additive (one new function, one new table); v1.2.75 does not use either, so the database stayed compatible with
the running app throughout. Before applying: pending was exactly these two, no remote-only versions. After: verify
PASS (nothing pending) and a non-mutating check PASS (malformed hash refused, an uncounted lookup stores nothing,
the browser key cannot call the function or read or write the ledger, ledger rows unchanged). Tooling:
`scripts/invoke-audit-closeout-migrations-production.ps1` (`identify`, `migrate`, `verify`, `check`).

Staging first (2026-12-12): both applied the same way with `scripts/invoke-audit-closeout-migrations-staging.ps1`;
verify PASS; smoke PASS (40 counted misses then the 41st `rate-limited`, uncounted lookups store nothing; ledger
duplicate claim `23505`, malformed id refused, release and reclaim; synthetic rows removed).

| | |
| --- | --- |
| Certified runtime | `d4d0e239843ded0f85889c6e1338d7788803bfa8` (clean worktree `C:/GitHub/mathnexa-f2-password`, own `npm ci`); deployed commit `a1637ad` differs only in `scripts/` |
| Production candidate | `dpl_ELWPuT4rih9auPxsnPoHYswNqs9g` (`https://mathnexa-platform-production-fbmrcv2rn-bright-path-ed-tech.vercel.app`) |
| Production runtime | `dpl_ELWPuT4rih9auPxsnPoHYswNqs9g`, promoted 2026-12-13 00:52 UTC; `/api/health` build `a1637ad`, payments `live` |
| Rollback runtime | `dpl_6baf7yhuYGM7NgNKpsrRwhs8w4Eq` (v1.2.75), retained: `npx vercel@59 promote dpl_6baf7yhuYGM7NgNKpsrRwhs8w4Eq --scope bright-path-ed-tech`. Safe with the migrations left in place |
| Pull request / tag | DesmondQuayson/math-word-hunt#90; tag `v1.2.76` |
| Pipeline | `RELEASE_PURPOSE=v1.2.76-audit-f4-b4`: preflight, probe-live (before), deploy-preview, probe-preview, promote, probe-live (after), all PASS |

## Gates

- Typecheck; lint 0 errors (11 warnings); unit platform-core 245/245, platform-web 2,027 + 2 skipped;
  `test:billing:security`; build; `test:security` 433/433 + bundle audits + 47 bypass tests.
- pgTAP 45 (live-room lookup) and 47 (email ledger): 35/35.
- Local e2e against the local Supabase stack: phase7c 17/17, Math Bingo Live 10/10, Math Race Champions 51/51,
  Polygon Showdown 28/28 (chromium).

## Live checks after promotion

- Health `ready`, build `a1637ad…`, payments `live`; `/`, `/pricing`, `/access`, `/sign-in`, `/forgot-password`,
  `/update-password`, `/math-games`, `/privacy`, `/terms` 200; unsigned webhook POST 400.
- `/join?code=987654` (valid format, no room) 200 with the default join screen, and the production failure store
  went from 0 to 1 row: the live route counts misses. `/join?code=000000` does not match the code pattern and is
  not looked up, as designed.
- Request logs for the new deployment after promotion: 0 responses 5xx, 0 error-level entries.
- The candidate deployment's source tree (`15fc60a…`) equals the deployed commit's tree.

## Not verified

- A real confirmation email after this release (no customer emails or charges were made to test it; the ledger path
  is covered by unit, pgTAP and staging smoke tests).
- A classroom-sized join on production.
