# MathNexa v1.2.82: Missouri alignment note without "MAP-style"

Released 2026-12-16 12:22 UTC. This follows ShowMe v1.2.31, which removed "MAP" from learner-facing text. The owner
asked for this change in the Claude Code session that day.

## What changed

The Missouri alignment note appears on `/about`, `/online-math-prep` and the `/map-prep` fallback. It comes from
`MISSOURI_ALIGNMENT_NOTE` in `apps/platform-web/lib/seo/platform-positioning.ts`.

- Before: "Includes practice aligned to Missouri MAP-style Grades 3–8 mathematics while also covering broadly useful
  grade-level math skills."
- After: "Includes practice aligned to Missouri Grades 3–8 mathematics standards while also covering broadly useful
  grade-level math skills."

The claim and its scope are unchanged. The note still has no official, endorsed or DESE wording, and the guard that
the product page never says "Missouri Learning Standards" still holds.

The following are also unchanged:

- route paths and the `map-prep` identifier;
- the owner-only admin "MAP Prep" labels;
- billing, entitlements, auth and analytics.

This supersedes the 2026-11-24 note in `docs/homepage-positioning-seo-v1.md` that kept "MAP-style Grades 3–8".

| Item       | Value                                                                                                                                                     |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tag        | `v1.2.82` on `678a852` (merge of PR #100)                                                                                                                 |
| Runtime    | `678a852`, deployed from clean worktree `C:/GitHub/mathnexa-v1-2-82` (detached, node_modules junction)                                                    |
| Production | `dpl_5P6prfTapjFUstTjZJpmVL8waibb`, promoted 2026-12-16 12:22 UTC; `/api/health` build `678a852`, payments `live`                                         |
| Rollback   | `dpl_DyBoCSeMR7A8mGu5kabNZyEzxYRz` (v1.2.81), retained: `npx vercel@59 promote dpl_DyBoCSeMR7A8mGu5kabNZyEzxYRz --scope bright-path-ed-tech`              |
| Pipeline   | `RELEASE_PURPOSE=v1.2.82-missouri-note-without-map`: preflight, probe-live (before), deploy-preview, probe-preview, promote, probe-live (after), all PASS |

## Verification

- Before the PR: the three affected test files (53 tests), typecheck, lint and the platform-web unit suite passed
  locally. The PR's Vercel checks passed.
- On the live site, `/`, `/about` and `/online-math-prep` contain no "MAP-style".
- `/about` and `/online-math-prep` each contain the new sentence once.
- Swapping the old sentence back into the live text reproduces the AI worker's previously pinned hashes exactly, so
  nothing else on those pages changed.

## AI worker

The weekly AI worker pins the text of `/about` and `/online-math-prep`. Its approved sources were re-baselined in the
private repository (merge `b562a06c`). The worker's own `refreshSources` passes against the live pages, and its test
suite passes, so the 2026-12-21 run is not blocked by this change.
