# Social campaign attribution

Status: built behind `MVH_CAMPAIGN_ATTRIBUTION`, **off by default**. Nothing is captured, stored,
counted, reported or described on the Privacy page until the owner turns it on (checklist below).

## Why

MathNexa's daily lesson reels on Facebook and Instagram link to public pages with campaign tags, for
example:

```
https://mathnexa.com/math-games/math-tug-of-war?utm_source=facebook&utm_medium=social&utm_campaign=daily_video_2026-12-19&utm_content=037-turnaround-multiplication
```

Before this change the site read only `utm_source`, and only into Vercel custom events. Those events
are switched off in production (`MVH_WEB_ANALYTICS` unset), GA4 drops query strings and social
referrers, and the server redirect to `/access` drops the tags. So the daily-video ledger had to record
each post's website sessions, registrations and paid subscriptions as "unavailable".

## What it does

It mirrors the Google Ads click attribution that already exists (docs/google-ads-conversion-tracking.md):

1. **Landing.** `components/analytics/campaign-capture.tsx` (rendered only when the flag is on) reads
   the tags on any page and posts them to `POST /api/campaign-landing`. The route (production platform
   and flag only, same-origin only, body capped at 1 KB):
   - keeps the post in the HttpOnly, Secure, SameSite=Lax cookie `mathnexa-campaign` for 30 days
     (the most recent post wins until an account holds one);
   - adds 1 to `campaign_landing_counts` for that US Central day and post. This happens once per
     browser, post and day, and no row about the visitor is written.
2. **Account.** Sign-up (`app/auth-actions.ts`) and the start of Checkout (`app/billing-actions.ts`)
   call `rememberCampaignForAccount`, next to the existing `rememberAdClickForAccount`. It stores the
   cookie's post in `social_campaign_attributions`, one row per account, first post wins, then clears
   the cookie. It never throws and never changes what either flow answers.
3. **Conversions.** Nothing new: `ads_conversion_events` already records `account_created` (email
   confirmed), `trial_started` and `subscription_started` (first real payment) for every account.
4. **Report.** Super Admin > Subscriber funnel gets a **Social campaigns** table (per post: landings,
   accounts created, emails confirmed, trials started, first payments, for the chosen period) and a
   "Accounts from a tagged social post" figure under Sources. Owner and test accounts are left out, as
   in the rest of the funnel. A record that cannot be read shows "Not recorded", never zero.

## Privacy and safety

- **Fixed vocabularies only.** The source must be a known social class (facebook, instagram, tiktok,
  youtube, pinterest, reddit, linkedin, x). Campaign and content must be lowercase letters, digits,
  `_` and `-` (at most 64 characters). Medium follows the same rule (at most 32 characters). An email
  address, a name with spaces, an encoded value or a token cannot be stored. The same rules are
  enforced in the browser, the route and the database (CHECK constraints).
- **Consent.** The same rule as ad measurement (`isAdMeasurementAllowedForRequest`): visitors in the
  United States only. It stays off with Global Privacy Control, and when the visitor turns ad
  measurement off on the Privacy page. That opt-out (`DELETE /api/ad-click`) now also clears the
  campaign cookie and erases the account's campaign.
- **No third parties.** Campaign names never go to Google, Vercel analytics or anyone else. GA4 and the
  Google tag are unchanged.
- **Deletion.** A deletion request removes the account's campaign at once (trigger). Deleting the
  account deletes it too (foreign key cascade).
- **Database.** RLS is forced with no policy. There is no grant for `anon` or `authenticated`, and the
  service role can only read. Writes go through `store_campaign_attribution`,
  `count_campaign_landing` and `erase_campaign_attribution` (service role only).
- **Bounded counts.** Only today, yesterday or tomorrow (US Central) can be counted, at most 500
  different posts a day, and at most 1,000,000 landings per row. A scripted client can still inflate a
  post's landing count (the route cannot tell a script from a browser), but that gives it no access to
  any data. Treat landings as approximate and accounts/trials/payments as exact.
- **Privacy page.** When the flag is on, the "Advertising measurement" section gains one paragraph
  describing this. If a CMS-managed privacy document is published, it replaces the coded page, so add
  the same paragraph there before turning the flag on.

## Known limits

- **Landings are fewer than views.** A landing is counted only after a visitor reaches mathnexa.com and
  only where measurement is allowed. Views happen on Facebook/Instagram.
- **Link the public page.** Link a public page such as `/math-games/math-tug-of-war`, not a play route.
  A play route redirects signed-out visitors to `/access` before any page renders, so the tags are lost
  there.
- **Instagram bio link.** A bio link carries no per-post tags. Bio visits count only if the bio link
  itself carries tags (for example `?utm_source=instagram&utm_medium=social&utm_campaign=bio`), and then
  only per campaign `bio`.
- **In-app browser email links.** If someone signs up inside a social app's in-app browser and confirms
  in another browser, the campaign is already stored with the account at sign-up, so it still counts.
- **Before the flag.** Nothing before the day the flag is turned on is counted.

## Owner checklist (to turn it on)

1. Review and merge the pull request (checks green). The migration
   `20261213100000_social_campaign_attribution.sql` is applied by the normal release path.
2. If a CMS privacy document is published, add the paragraph from `app/privacy/page.tsx` to it.
3. In Vercel > Project > Settings > Environment Variables, add `MVH_CAMPAIGN_ATTRIBUTION` = `enabled` for
   **Preview** first, redeploy, and check on the preview:
   - Open a public page with the example tags above. `mathnexa-campaign` appears under DevTools >
     Application > Cookies, marked HttpOnly.
   - Create a test account (a reserved test address). In Supabase, `social_campaign_attributions` holds
     one row for it and `campaign_landing_counts` holds the landing.
   - Super Admin > Subscriber funnel shows "Social campaigns". Test accounts are left out of the counts
     there, by design.
4. Add the same variable for **Production** and redeploy. Nothing earlier is backfilled.
5. To turn it off: remove the variable and redeploy. The tables stay (they hold no personal values).
   Erase them if wanted.

## Reading the numbers into the daily-video ledger

In `C:/GitHub/mathnexa-daily-video`, the 24-hour and 7-day readings take these values from Super
Admin > Subscriber funnel > Social campaigns:
- Use a custom range from the post's day to the reading day.
- Find the row whose campaign is `daily_video_<date>`. On Facebook, use the row whose content is the
  episode id.
- Record:

```
node bin/daily.mjs record-metrics --date <date> --platform facebook --window 24h --source "MathNexa admin, Social campaigns" --website-sessions <Landings> --registrations <Accounts created> --paid-subscriptions <First payments> ...
```

"Landings" is the closest measure of sessions (one per browser, post and day, where measurement is
allowed). Record Instagram rows only when the bio link carries tags. Otherwise leave them
"unavailable".
