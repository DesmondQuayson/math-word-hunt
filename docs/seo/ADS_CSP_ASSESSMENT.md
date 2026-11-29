# Inherited Ads CSP restriction — separate assessment

November 28, 2026. Assessment and staging plan only; production policy and GTM
remain unchanged. This is separate from the released eight-page GA4 change.

## Observed behavior and likely impact

The production QA session received Ads `/ccm/collect` HTTP 200 from
`www.google.com` with natural US G111/npa=1, before and after PR #56 release.
After the site's existing measurement opt-out, the tag attempted an **image**
request to `https://pagead2.googlesyndication.com/ccm/collect`, G100/npa=1. Native
DevTools reported `blocked:csp`, so that request did not reach Google.

`GOOGLE_TAG_SOURCES.img` in `apps/platform-web/lib/security/headers.mjs` omits
that origin. PR #56 only conditionally adds the two reviewed GA collector origins;
it preserves the earlier Ads lists. This establishes the restriction's inherited
source, rather than blaming GA4 activation. No denied-session pre-release browser
comparison was made. Google's [official CSP guidance](https://developers.google.com/tag-platform/security/guides/csp)
lists this origin among Ads image/connect requirements.

The blocked ping can reduce cookieless Ads measurement available under the site's
existing advanced Consent Mode policy. Its frequency and effect on modelling,
attribution or conversion totals are **unavailable**. No customer conversion or
real payment was submitted; no server-import delivery was tested here. A blocked
browser measurement ping is not evidence of failed subscriptions or payments.
Granted-session receipt does not establish conversion accuracy either.

## Minimal proposal, held for protected staging

Prepare a separate application branch from current main. Add only
`https://pagead2.googlesyndication.com` to the Ads image source list, initially
in the protected staging candidate. Do not copy Google's entire host table,
add wildcards, new script/frame hosts, or relax consent. Do not publish GTM.
The draft one-line change would be:

```diff
-  img: Object.freeze(["https://www.google.com", "https://www.googletagmanager.com"]),
+  img: Object.freeze(["https://www.google.com", "https://www.googletagmanager.com", "https://pagead2.googlesyndication.com"]),
```

This diff is deliberately **not applied** to the application. It permits a new
external destination and needs concrete staging evidence and owner production
review. It would not itself grant storage, personalize ads or add a conversion.

Staging validation must use a new anonymous session and the existing Privacy
control. Compare granted and withdrawn requests, verify G100/npa=1 after opt-out,
and inspect whether the specific image now receives a successful Google response.
Keep GA4's eight-page scope, URL sanitization, excluded direct routes and
public/protected navigation checks intact. Check existing security/consent tests,
then normal candidate and live release gates if the owner later approves.
Physical GPC/non-US tests remain separate; never force consent to make a check pass.

Rollback would restore the prior CSP/application deployment through the established
pipeline; no GTM version or credential change is involved. There is no approved
production fix, quantified loss or demonstrated conversion improvement yet.
