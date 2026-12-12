# MathNexa v1.2.74 — security fixes from the 2026-12-12 overnight audit

Released 2026-12-12 04:08 UTC under the owner's production approval for targeted, reversible fixes found by the
overnight audit ("My existing production approval extends to targeted, reversible fixes from this audit after the
required checks pass"). Manual staging and physical-device review remain deferred by the owner.

## What changed (`501bf45`)

1. **Supabase session cookies are HttpOnly.** `sb-<ref>-auth-token*` cookies are set with `HttpOnly`,
   `SameSite=Lax` and `Secure` (on https) by both server clients (`lib/supabase/server.ts`, `lib/supabase/proxy.ts`,
   via `lib/supabase/cookie-options.ts`). The `@supabase/ssr` default (`httpOnly: false`, no `Secure`) let any page
   script read the access and refresh tokens; the app never uses a browser Supabase client. Cookie lifetime is
   unchanged. Existing visitors' cookies take the new attributes at the next session refresh.
2. **No second Stripe subscription.** `activateConsumerSetupCheckout` now asks Stripe for a non-terminal subscription
   on the customer and reuses it before calling `subscriptions.create`. Before, only the local projection was
   checked, so a webhook retry after Stripe's ~24-hour idempotency window (or two setup sessions completing close
   together) could start a second billed subscription. Not observed in live data.
3. **School access code limiter groups IPv6 by /64** (`lib/school-access/rate-limit.ts`), so rotating addresses
   inside one allocation no longer gives fresh guessing budgets. IPv4 behaviour is unchanged.

Unchanged: prices, trial, Checkout terms, entitlement policy (first-charge no grace, 7-day renewal grace), access
codes and their values, subscriber records, emails, Super Admin, analytics, migrations, environment variables,
dependencies (Next.js 16.4.5, sharp 0.35.5).

| | |
| --- | --- |
| Certified runtime | `501bf458e52930ca99219aec406eca3ec815c330` (clean worktree `C:/GitHub/mathnexa-overnight-2026-12-12`, own `npm ci`) |
| Production candidate | `dpl_GtAnfV77yrMge3rGNpcCkv7eT847` (`https://mathnexa-platform-production-5k9n764nx-bright-path-ed-tech.vercel.app`) |
| Production runtime | `dpl_GtAnfV77yrMge3rGNpcCkv7eT847`, promoted 2026-12-12 04:08 UTC; `/api/health` build `501bf45…`, payments `live` |
| Rollback runtime | `dpl_4oBexRvhh7HRtViHjhdA7nhciB6a` (v1.2.73), retained: `npx vercel@59 promote dpl_4oBexRvhh7HRtViHjhdA7nhciB6a --scope bright-path-ed-tech` |
| Pull request / tag | DesmondQuayson/math-word-hunt#88; tag `v1.2.74` on `501bf45` |
| Pipeline | `RELEASE_PURPOSE=v1.2.74-security-cookies-subscription-ipv6`: preflight, probe-live (before), deploy-preview, probe-preview, promote, probe-live (after): all PASS |

## Gates (same content as `501bf45`)

- Typecheck; lint 0 errors; unit platform-core 245/245, platform-web 1,993 + 1 skipped; `test:security`;
  `test:billing:security`; build.
- Each new unit test was run against the previous code and failed (cookie options passed by both clients;
  Stripe-side reuse; IPv6 /64 bucket).
- Local e2e against the local Supabase stack and the fixture Stripe provider: phase7c 17/17 (trial, first charge,
  resubscribe, confirmation email once), phase7b 10/10 (new assertion: session cookies HttpOnly and absent from
  `document.cookie`), school-access 24/24, phase8a 4/5. The phase8a failure (admin menu expects 12 links, finds 13)
  fails identically on unchanged `1a2f0d2` and is a stale assertion, not a regression.

## Live checks after promotion

- Health `ready`, build `501bf45`, payments `live`; 10 public pages 200; unsigned webhook POST 400.
- Signed-out `map-prep/pass?to=/grades/10` 307 to `/access`; `showme.mathnexa.com` 401 without a pass.
- Production request logs since promotion: 0 responses 5xx, 0 error-level entries.
- Read-only billing reconcile before and after: 7 subscriptions, same states; 0 undelivered webhook events;
  0 paid-but-denied.

## Not verified

- The cookie attributes on the live host after a real sign-in (needs a signed-in account; Claude does not enter
  passwords). Verified locally with real Supabase Auth.
- A real Stripe checkout or webhook retry on production (live billing is read-only for this audit).
