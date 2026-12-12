# MathNexa v1.2.72 and v1.2.73 — Online Math Prep Grades 1–12

Both releases ran under the owner's standing production authorization for the Grades 9–12 work ("Production
release is already authorized; manual review remains deferred"). Manual staging review and physical-device review
were deferred by the owner and are **not passed**.

## v1.2.72 — homepage Grade 9–12 keys and "Grades 1–12" wording

Released 2026-12-11 22:41 UTC.

- `d76d092`: `ONLINE_MATH_PREP_GRADES` covers Grades 1–12; the homepage grade selector shows 12 keys (3×4 grid,
  2×6 under 21rem / 320 px). "Grades 1–12" wording on the homepage, `/online-math-prep` (names Grade 9 Algebra I,
  Grade 10 Geometry, Grade 11 Algebra II, Grade 12 Precalculus and Trigonometry), `/about`, `/map-prep` and SEO
  metadata.
- Grade links use the existing access-controlled pass route (`/showme/pass?to=/grades/N`). `safeShowMeReturnPath`
  is unchanged. Live check: signed out, `pass?to=/grades/9` … `/grades/12` answer 307 to `/access` with the return
  cookie set to the requested grade; `//evil.com` is refused (also sent to `/access`).

| | |
| --- | --- |
| Production runtime | `dpl_HtVRH2nEyG5WPoa21KG9X8dDUZL3`, built from `d76d092`. |
| Rollback runtime | `dpl_9jtoFAaedbRDHDA6NsCoidRFq1i6` (v1.2.71, build `cbe4a10`). |
| Pull request / tag | DesmondQuayson/math-word-hunt#85 (main fast-forwarded `5f99e96` → `d76d092`); tag `v1.2.72`. |
| Pipeline | preflight, probe-live (before), deploy-preview, probe-preview, promote, probe-live (after): all PASS. |
| Coupling | ShowMe must stay on v1.2.29 or later (it serves the Grades 9–12 routes). Rolling ShowMe back to v1.2.28 would leave the Grade 9–12 keys pointing at missing grades. |

## v1.2.73 — share card and AI publishing check say Grades 1–12

Released 2026-12-12 03:38 UTC.

- `1a2f0d2` (DesmondQuayson/math-word-hunt#86): new link-preview card `media/social/mathnexa-share-grades-1-12.png`
  ("Online Math Prep for Grades 1–12"); the old file names `mathnexa-share-grades-1-8.png` and `mathnexa-share.png`
  serve byte-identical copies of the new card so cached links show the right text. The public AI publishing check
  (`scripts/seo/publish/apply.mjs`) now requires "Grades 1–12" and rejects any other grade range. SEO briefs carry a
  dated note. The private AI worker was updated in mathnexa-private-reports#13 (merged).
- Application change on the website: the `og:image` / `twitter:image` URL and the three PNG files. Nothing else that
  runs on the website changed.

| | |
| --- | --- |
| Certified runtime | `1a2f0d2729c3510a99a410da0228eb66be0e04b5` (clean worktree `C:/GitHub/mathnexa-grades-9-12`). |
| Production candidate | `dpl_4oBexRvhh7HRtViHjhdA7nhciB6a` (`https://mathnexa-platform-production-cz9eg3dy8-bright-path-ed-tech.vercel.app`). |
| Production runtime | `dpl_4oBexRvhh7HRtViHjhdA7nhciB6a`, promoted 2026-12-12 03:38 UTC. `/api/health` reports build `1a2f0d2…`, payments `live`. |
| Rollback runtime | `dpl_HtVRH2nEyG5WPoa21KG9X8dDUZL3` (v1.2.72), retained: `npx vercel@59 promote dpl_HtVRH2nEyG5WPoa21KG9X8dDUZL3 --scope bright-path-ed-tech`. |
| Pipeline | `RELEASE_PURPOSE=v1.2.73-share-card-grades-1-12`: preflight PASS, probe-live (before) PASS, deploy-preview PASS, probe-preview PASS (webhook reached, unsigned request 400), promote PASS, probe-live (after) PASS. |
| Gates reused | PR #86 gates on the identical commit: typecheck, lint 0 errors, `lib/seo` + `components/public` 149/149, SEO script tests 81/81, `test:security`, build, Vercel preview. |
| Live check | `/`, `/online-math-prep`, `/about`, `/pricing` carry `og:image` `…/mathnexa-share-grades-1-12.png`; all three PNG names answer 200 `image/png`, 313,036 bytes, identical SHA-256 to the committed file; the card reads "Online Math Prep for Grades 1–12"; the homepage contains no "Grades 1–8". |
| Migration / environment / dependencies | None / unchanged / unchanged (Next.js 16.4.5, sharp 0.35.5). |
| Tag | `v1.2.73` on `1a2f0d2`. |

Unchanged in both releases: billing, prices, trials, Checkout, entitlements, access codes, subscriber records,
emails, Super Admin, analytics settings, Stripe and Supabase configuration.

## Not verified

- Signed-in entry to a Grade 9–12 course and the access-code return path with a real signed-in account (Claude does
  not enter passwords or access codes).
- Social-platform previews (Facebook, X, LinkedIn caches refresh on their own schedule).
- Physical iPhone, iPad and desktop Safari.
