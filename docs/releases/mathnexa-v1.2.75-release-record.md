# MathNexa v1.2.75 — audit closeout fixes

Released 2026-12-12 20:28 UTC under the owner's closeout brief ("I authorize focused fixes and releases through the existing
checked workflow"). Follow-up to v1.2.74 and the 2026-12-12 overnight audit. No database migrations.

## What changed (`64ad63b`)

1. **A new password needs a recent recovery link (ON-03, audit F-2).** `updatePasswordAction` reads the session's
   claims (`getClaims()`) and continues only when the `amr` list holds a `recovery` entry less than one hour old
   (`lib/auth/recovery-session.ts`). An ordinary signed-in session, including a borrowed or stolen one, is refused
   before Supabase is called, and an `AUTHORIZATION_DENIED` security event (`scope: password-change`) is recorded.
   After a change, other sessions are still signed out. The hosted Supabase setting "Require current password when
   updating" is not switched on by this release (owner step, below).
2. **One subscription when setup activations race (B1).** The `subscriptions.create` idempotency key is now the
   customer plus the number of subscriptions Stripe already holds for it, so two activations that run at the same
   time send the same key and Stripe creates one subscription. The v1.2.74 Stripe-side reuse check stays in place for
   later retries.
3. **A stale `invoice.paid` retry still records payment evidence (B2).** The synchronizer re-reads the subscription
   from Stripe and stores it as a reconciliation, so `first_paid_at` is not left empty.
4. **Stuck webhook receipts are reported (B3).** The daily reconciliation counts receipts left in processing or
   retryable states and records `WEBHOOK_RECEIPTS_STUCK`. Reporting only; nothing is replayed automatically.
5. **Publish workflow token (R-1).** The `implement` job checks out with `persist-credentials: false`; the write token
   is passed only to the push step as a masked header.
6. **Tests (T-1).** phase8a asserts the exact 13-entry Super Admin module list instead of a count.

Unchanged: prices, trial, Checkout terms, entitlement policy, access codes, subscriber records, emails, migrations,
environment variables, dependencies.

Held for a later release, because they need hosted migrations first: F-4 (live-room lookup failure budget,
migration `20261212100000`) and B4 (confirmation email ledger, migration `20261212110000`), on branch
`fix/audit-closeout-2026-12-12`.

| | |
| --- | --- |
| Certified runtime | `64ad63b4b87602aac20e68872fb93a2281ce57e6` (clean worktree `C:/GitHub/mathnexa-f2-password`, own `npm ci`) |
| Production candidate | `dpl_6baf7yhuYGM7NgNKpsrRwhs8w4Eq` (`https://mathnexa-platform-production-6vwdblii1-bright-path-ed-tech.vercel.app`) |
| Production runtime | `dpl_6baf7yhuYGM7NgNKpsrRwhs8w4Eq`, promoted 2026-12-12 20:28 UTC; `/api/health` build `64ad63b`, payments `live` |
| Rollback runtime | `dpl_GtAnfV77yrMge3rGNpcCkv7eT847` (v1.2.74), retained: `npx vercel@59 promote dpl_GtAnfV77yrMge3rGNpcCkv7eT847 --scope bright-path-ed-tech` |
| Pull request / tag | DesmondQuayson/math-word-hunt#89; tag `v1.2.75` |
| Pipeline | `RELEASE_PURPOSE=v1.2.75-audit-closeout`: preflight, probe-live (before), deploy-preview, probe-preview, promote, probe-live (after) |

## Gates

- Typecheck; lint 0 errors (11 warnings); unit platform-core 245/245, platform-web 2,012 + 2 skipped;
  `test:billing:security`; build; `test:security` 433/433.
- The new password-change unit tests fail against the previous action (3 failures) and pass now.
- Local e2e against the local Supabase stack and fixture Stripe provider: phase7b 11/11 (new: a password session is
  refused; the real recovery link from the local mail catcher sets the password; a used link cannot be replayed),
  phase7c 17/17, phase8a 5/5, school-access 24/24.
- Isolated Supabase Auth (GoTrue v2.195, own network, removed afterwards): with "Require current password" off, a
  password session changes the password directly (the gap); with it on, 14/14 checks: session-only and wrong current
  password refused, correct current password works, the recovery session changes it without the current password,
  PKCE code reuse and used links refused, expired and tampered tokens refused.
- B1 in Stripe test mode: two simultaneous activations and a delayed retry leave one subscription (two before the
  fix); test customers deleted.

## Live checks after promotion

- Health `ready`, build `64ad63b…`, payments `live`; `/`, `/pricing`, `/access`, `/sign-in`, `/forgot-password`,
  `/update-password`, `/math-games`, `/privacy`, `/terms` 200; unsigned webhook POST 400.
- Signed-out `map-prep/pass?to=/grades/10` 307 to `/access`; `showme.mathnexa.com` 401 without a pass.
- Request logs for the new deployment after promotion: 0 responses 5xx, 0 error-level entries.
- The candidate deployment's source tree (`df363dc…`) equals the certified commit's tree.
- Earlier the same day on v1.2.74 (unchanged by this release): a real site session refresh wrote
  `sb-<ref>-auth-token` with `Secure; HttpOnly; SameSite=lax`; sign-out cleared it and Supabase refused the old token.

## Owner step

After this release: Supabase Dashboard → Authentication → Providers → Email → turn on **"Require current password
when updating"** on staging, check a recovery link still sets a password there, then turn it on for production.
This adds the provider-side check for direct API calls; recovery sessions are exempt by design. Do not rely on
"Secure password change" alone: it exempts sessions younger than 24 hours.

## Not verified

- A real recovery email on production (needs a readable controlled inbox).
- Signed-in entitled journeys on the live host (Grades 9–12 content, narration, downloads, progress).
