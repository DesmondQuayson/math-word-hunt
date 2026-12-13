/**
 * Social campaign attribution — hosted STAGING review in real browsers.
 *
 * Launched by scripts/invoke-campaign-attribution-staging.ps1 -Stage review against a
 * mathnexa-platform-staging preview, with EXPECT_FLAG=off or on:
 *
 *   off  the deployment does not set MVH_CAMPAIGN_ATTRIBUTION: a tagged landing sends
 *        nothing, keeps no cookie and counts nothing, the route answers 404, and the
 *        Privacy page does not describe the feature. Pages lay out as before on
 *        desktop and phones (screenshots in EVIDENCE_DIR).
 *   on   the preview sets it: the consent rule (Global Privacy Control), the
 *        HttpOnly cookie, one aggregate landing per browser, post and day, personal
 *        values never sent, the campaign reaching the account when Checkout starts,
 *        the Privacy paragraph and the opt-out erasing the account's campaign.
 *
 * What it does NOT do: sign up through the form (that sends a confirmation email;
 * covered by unit tests), enter a card on Stripe's page (Checkout is followed only
 * until Stripe's hosted page or an honest "unavailable"), or open the Super Admin
 * funnel (MFA; its counting rules are unit-tested). Synthetic accounts only
 * (`campaign-review-*@example.invalid`), deleted afterwards, with the landing rows
 * this run created. Prints redacted JSON evidence; secrets never reach stdout.
 */
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

import { chromium, devices, webkit } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

import { sessionCookies } from "./polygon-showdown-staging-session.mjs";
import { createProtectionBypass } from "./vercel-protection-bypass.mjs";

const STAGING_PROJECT_REF = "gcmuhzxkwvfireyrearl";
const origin = (process.env.STAGING_ORIGIN ?? "").trim().replace(/\/$/, "");
if (!/^https:\/\/mathnexa-platform-staging-[a-z0-9]+-bright-path-ed-tech\.vercel\.app$/.test(origin)) throw new Error("STAGING_ORIGIN must be a mathnexa-platform-staging deployment URL");
for (const name of Object.keys(process.env)) if (/_LIVE_|_PRODUCTION_|_READONLY_/.test(name)) throw new Error(`refusing: ${name} is present in this process`);
const flag = (process.env.EXPECT_FLAG ?? "").trim();
if (flag !== "off" && flag !== "on") throw new Error("EXPECT_FLAG must be off or on");
const secretKey = (process.env.SUPABASE_SECRET_KEY ?? "").trim();
const publishableKey = (process.env.SUPABASE_PUBLISHABLE_KEY ?? "").trim();
const bypass = (process.env.VERCEL_AUTOMATION_BYPASS_SECRET ?? "").trim();
if (secretKey.length < 20 || publishableKey.length < 20 || bypass.length < 20) throw new Error("missing staging entries");
const profiles = (process.env.REVIEW_PROJECTS || "chromium,mobile-chrome,mobile-safari").split(",").map((name) => name.trim()).filter(Boolean);
const evidenceDir = (process.env.EVIDENCE_DIR ?? "").trim();
if (evidenceDir) mkdirSync(evidenceDir, { recursive: true });

const supabaseUrl = `https://${STAGING_PROJECT_REF}.supabase.co`;
const admin = createClient(supabaseUrl, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
const protection = createProtectionBypass({ origin, secret: bypass });
const run = randomBytes(4).toString("hex");
const secrets = [secretKey, publishableKey, bypass];
const redact = (text) => secrets.reduce((value, secret) => value.split(secret).join("[redacted]"), protection.redact(String(text)));
const PARAGRAPH = "one of MathNexa’s own social media posts";
const CONTENT = "037-turnaround-multiplication";
const centralToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

const PROFILES = {
  chromium: { engine: chromium, options: devices["Desktop Chrome"] },
  webkit: { engine: webkit, options: devices["Desktop Safari"] },
  "mobile-chrome": { engine: chromium, options: devices["Pixel 7"] },
  "mobile-safari": { engine: webkit, options: devices["iPhone 14"] }
};

const evidence = { origin, flag, run, startedAt: new Date().toISOString(), profiles: {} };
const failures = [];
function check(profile, name, condition, detail) {
  const entry = evidence.profiles[profile] ??= { checks: {} };
  entry.checks[name] = condition ? "pass" : `FAIL${detail === undefined ? "" : `: ${redact(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 400)}`}`;
  if (!condition) failures.push(`${profile}: ${name}`);
}

async function open(browser, options, visitor = {}) {
  const context = await browser.newContext({ ...options });
  await protection.install(context);
  if (visitor.gpc) await context.addInitScript(() => Object.defineProperty(navigator, "globalPrivacyControl", { value: true, configurable: true }));
  await context.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => { if (!String(event.blockedURI).startsWith("https://vercel.live")) window.__cspViolations.push(`${event.violatedDirective} ${event.blockedURI}`); });
  });
  const landings = [];
  context.on("request", (request) => {
    try {
      if (new URL(request.url()).pathname === "/api/campaign-landing") landings.push({ method: request.method(), body: request.postDataJSON?.() ?? null });
    } catch {
      // Not a URL the page fetched.
    }
  });
  return { context, landings };
}
const settle = (page) => page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
const campaignCookie = async (context) => (await context.cookies(origin)).find((cookie) => cookie.name === "mathnexa-campaign") ?? null;
const tagged = (campaign, path = "/math-games/math-tug-of-war") => `${origin}${path}?utm_source=facebook&utm_medium=social&utm_campaign=${campaign}&utm_content=${CONTENT}`;
const overflow = (page) => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth);
async function landingRow(campaign) {
  const { data, error } = await admin.from("campaign_landing_counts").select("day, source_class, content, landings").eq("campaign", campaign);
  if (error) return { error: error.message };
  return data ?? [];
}
async function shot(page, profile, name) {
  if (!evidenceDir) return;
  await page.screenshot({ path: join(evidenceDir, `${flag}-${profile}-${name}.png`), fullPage: false }).catch(() => undefined);
}

async function reviewOff(name) {
  const { engine, options } = PROFILES[name];
  const browser = await engine.launch();
  const campaign = `review_${run}_${name.replace(/[^a-z]/g, "")}`;
  try {
    const { context, landings } = await open(browser, options);
    const page = await context.newPage();
    const response = await page.goto(tagged(campaign), { waitUntil: "load" });
    await settle(page);
    await page.waitForTimeout(1500);
    check(name, "the tagged Tug of War page loads", response?.status() === 200 && await page.getByRole("heading", { name: "Math Tug of War", level: 1 }).isVisible(), response?.status());
    check(name, "nothing is sent to /api/campaign-landing", landings.length === 0, landings);
    check(name, "no campaign cookie is kept", (await campaignCookie(context)) === null);
    check(name, "no horizontal overflow on the tagged page", (await overflow(page)) <= 1, await overflow(page));
    check(name, "no CSP violation", (await page.evaluate(() => window.__cspViolations)).length === 0, await page.evaluate(() => window.__cspViolations));
    await shot(page, name, "tug-of-war");
    const direct = await context.request.post(`${origin}/api/campaign-landing`, { data: { utm_source: "facebook", utm_campaign: campaign }, headers: { "sec-fetch-site": "same-origin", origin }, maxRedirects: 0 });
    check(name, "the route answers 404 while the flag is off", direct.status() === 404, direct.status());
    await page.goto(`${origin}/privacy`, { waitUntil: "load" });
    await settle(page);
    check(name, "the Privacy Notice still describes advertising measurement", await page.getByRole("heading", { name: "Advertising measurement" }).isVisible());
    check(name, "the Privacy Notice does not describe campaign attribution", !(await page.locator("main").innerText()).includes(PARAGRAPH));
    check(name, "no horizontal overflow on the Privacy page", (await overflow(page)) <= 1, await overflow(page));
    await page.getByRole("heading", { name: "Advertising measurement" }).scrollIntoViewIfNeeded();
    await shot(page, name, "privacy");
    const rows = await landingRow(campaign);
    check(name, "no landing was counted", Array.isArray(rows) ? rows.length === 0 : /does not exist|schema cache|Could not find/i.test(rows.error), rows);
    await context.close();
  } finally {
    await browser.close();
  }
}

async function reviewOn(name) {
  const { engine, options } = PROFILES[name];
  const browser = await engine.launch();
  const short = name.replace(/[^a-z]/g, "");
  const campaign = `review_${run}_${short}`;
  const account = { email: `campaign-review-${run}-${short}@example.invalid`, password: `${randomBytes(18).toString("base64url")}Aa1!` };
  let userId = null;
  try {
    // --- 1. Global Privacy Control: nothing sent, kept or counted.
    {
      const { context, landings } = await open(browser, options, { gpc: true });
      const page = await context.newPage();
      await page.goto(tagged(`${campaign}_gpc`), { waitUntil: "load" });
      await settle(page);
      await page.waitForTimeout(1500);
      check(name, "GPC: the page does not hand the campaign to the server", landings.length === 0, landings);
      check(name, "GPC: no campaign cookie", (await campaignCookie(context)) === null);
      const rows = await landingRow(`${campaign}_gpc`);
      check(name, "GPC: no landing counted", Array.isArray(rows) && rows.length === 0, rows);
      await context.close();
    }

    // --- 2. A visitor from the post: cookie, one landing, once per day; personal values never leave the page.
    const created = await admin.auth.admin.createUser({ email: account.email, password: account.password, email_confirm: true, user_metadata: { synthetic_run_id: run, purpose: "campaign-attribution-staging-review" } });
    if (created.error || !created.data.user) throw new Error("synthetic-user-failed");
    userId = created.data.user.id;
    const { context, landings } = await open(browser, options);
    const page = await context.newPage();
    const answered = page.waitForResponse((reply) => new URL(reply.url()).pathname === "/api/campaign-landing" && reply.request().method() === "POST", { timeout: 30_000 });
    const response = await page.goto(tagged(campaign), { waitUntil: "load" });
    const landing = await answered;
    const setCookie = (await landing.headerValue("set-cookie")) ?? "";
    check(name, "the tagged Tug of War page loads", response?.status() === 200 && await page.getByRole("heading", { name: "Math Tug of War", level: 1 }).isVisible(), response?.status());
    check(name, "the landing is answered 204", landing.status() === 204, landing.status());
    check(name, "the campaign cookie is HttpOnly, Secure, SameSite=Lax, 30 days", /^mathnexa-campaign=[A-Za-z0-9_-]+; Path=\/; Expires=[^;]+; Max-Age=2592000; Secure; HttpOnly; SameSite=lax$/i.test(setCookie), setCookie.replace(/=[A-Za-z0-9_-]{20,}/, "=[value]"));
    check(name, "page scripts cannot read the campaign cookie", !(await page.evaluate(() => document.cookie)).includes("mathnexa-campaign"));
    check(name, "only the four campaign tags were handed over", JSON.stringify(Object.keys(landing.request().postDataJSON() ?? {}).sort()) === JSON.stringify(["utm_campaign", "utm_content", "utm_medium", "utm_source"]));
    await settle(page);
    check(name, "no horizontal overflow on the tagged page", (await overflow(page)) <= 1, await overflow(page));
    check(name, "no CSP violation on the tagged page", (await page.evaluate(() => window.__cspViolations)).length === 0, await page.evaluate(() => window.__cspViolations));
    await shot(page, name, "tug-of-war");
    check(name, "one landing counted for today and this post", JSON.stringify(await landingRow(campaign)) === JSON.stringify([{ day: centralToday(), source_class: "facebook", content: CONTENT, landings: 1 }]), await landingRow(campaign));
    const again = page.waitForResponse((reply) => new URL(reply.url()).pathname === "/api/campaign-landing" && reply.request().method() === "POST", { timeout: 30_000 });
    await page.reload({ waitUntil: "load" });
    check(name, "a reload is answered 204", (await again).status() === 204);
    check(name, "a reload counts no second landing", (await landingRow(campaign))[0]?.landings === 1, await landingRow(campaign));
    const before = landings.length;
    await page.goto(`${origin}/math-games/math-tug-of-war?utm_source=facebook&utm_campaign=jane%40example.com&utm_content=Jane%20Doe`, { waitUntil: "load" });
    await settle(page);
    await page.waitForTimeout(1000);
    check(name, "an address in the campaign tag is never sent", landings.length === before, landings.slice(before));

    // --- 3. The account that starts Checkout from that visit keeps the campaign.
    await page.goto(`${origin}/sign-in`, { waitUntil: "load" });
    await page.getByLabel("Email address").fill(account.email);
    await page.locator("input[name=\"password\"]").fill(account.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL((url) => !url.pathname.startsWith("/sign-in"), { timeout: 45_000 }).catch(() => undefined);
    await settle(page);
    let signedIn = !new URL(page.url()).pathname.startsWith("/sign-in");
    if (!signedIn) {
      const session = await sessionCookies(supabaseUrl, publishableKey, account.email, account.password);
      await context.addCookies(session.cookies.map((cookie) => ({ ...cookie, url: origin, httpOnly: false, secure: true, sameSite: "Lax" })));
      await page.goto(`${origin}/account`, { waitUntil: "load" });
      signedIn = !new URL(page.url()).pathname.startsWith("/access");
    }
    check(name, "the synthetic account is signed in", signedIn, page.url());
    check(name, "signing in alone keeps nothing with the account", (await admin.from("social_campaign_attributions").select("user_id").eq("user_id", userId)).data?.length === 0);
    await page.goto(`${origin}/pricing`, { waitUntil: "load" });
    for (const checkbox of await page.getByRole("checkbox").all()) await checkbox.check();
    await page.getByRole("button", { name: "Start free trial" }).click();
    await page.waitForURL((url) => url.hostname === "checkout.stripe.com" || url.searchParams.has("billing"), { timeout: 60_000 }).catch(() => undefined);
    const checkout = new URL(page.url());
    const onStripe = checkout.hostname === "checkout.stripe.com" && checkout.pathname.includes("cs_test_");
    const unavailable = checkout.origin === origin && checkout.searchParams.get("billing") === "unavailable";
    (evidence.profiles[name] ??= { checks: {} }).checkout = onStripe ? "Stripe hosted Checkout opened in test mode (no card entered)" : unavailable ? "this preview answered billing unavailable (no provider session)" : `unexpected: ${checkout.hostname}${checkout.pathname}`;
    check(name, "asking for Checkout ends on Stripe's test page or an honest unavailable notice", onStripe || unavailable, `${checkout.hostname}${checkout.pathname.slice(0, 24)}`);
    const stored = await admin.from("social_campaign_attributions").select("source_class, medium, campaign, content, capture_point").eq("user_id", userId).maybeSingle();
    check(name, "asking for Checkout kept the post with the account", JSON.stringify(stored.data) === JSON.stringify({ source_class: "facebook", medium: "social", campaign, content: CONTENT, capture_point: "checkout" }), stored.data ?? stored.error?.message);
    check(name, "the browser copy is cleared once the account holds the post", (await campaignCookie(context)) === null);

    // --- 4. The Privacy paragraph, and the opt-out erasing the account's campaign.
    await page.goto(tagged(`${campaign}_second`), { waitUntil: "load" });
    await settle(page);
    check(name, "a later post sets the cookie again (the account keeps its first)", (await campaignCookie(context)) !== null);
    await page.goto(`${origin}/privacy`, { waitUntil: "load" });
    await settle(page);
    check(name, "the Privacy Notice describes campaign attribution", (await page.locator("main").innerText()).includes(PARAGRAPH));
    check(name, "no horizontal overflow on the Privacy page", (await overflow(page)) <= 1, await overflow(page));
    await page.getByText(PARAGRAPH, { exact: false }).scrollIntoViewIfNeeded();
    await shot(page, name, "privacy");
    const forgotten = page.waitForResponse((reply) => new URL(reply.url()).pathname === "/api/ad-click" && reply.request().method() === "DELETE", { timeout: 30_000 });
    await page.getByRole("button", { name: "Turn off ad measurement" }).click();
    check(name, "turning ad measurement off is answered 204", (await forgotten).status() === 204);
    await page.getByText("Ad measurement is off in this browser.", { exact: false }).waitFor({ timeout: 15_000 });
    const erased = await admin.from("social_campaign_attributions").select("user_id", { count: "exact", head: true }).eq("user_id", userId);
    check(name, "it erases the campaign kept with the signed-in account", erased.count === 0, erased.count);
    check(name, "it clears the campaign cookie", (await campaignCookie(context)) === null);
    const after = landings.length;
    await page.goto(tagged(`${campaign}_after`), { waitUntil: "load" });
    await settle(page);
    await page.waitForTimeout(1000);
    check(name, "after opting out, a tagged landing sends nothing", landings.length === after, landings.slice(after));
    await context.close();
  } finally {
    if (userId) {
      await admin.from("billing_subscriptions").delete().eq("owner_consumer_id", userId);
      await admin.from("consumer_game_entitlements").delete().eq("user_id", userId);
      await admin.from("consumer_commercial_acceptances").delete().eq("owner_user_id", userId);
      await admin.from("billing_customers").delete().eq("owner_consumer_id", userId);
      const deleted = await admin.auth.admin.deleteUser(userId);
      (evidence.profiles[name] ??= { checks: {} }).cleanup = deleted.error ? `delete-user-failed: ${deleted.error.message}` : "synthetic account deleted";
      if (deleted.error) failures.push(`${name}: cleanup`);
    }
    await browser.close();
  }
}

let exitCode = 1;
try {
  const health = await fetch(`${origin}/api/health`, { headers: protection.headersFor(`${origin}/api/health`), redirect: "manual" });
  const body = await health.json().catch(() => ({}));
  evidence.health = { status: health.status, build: body.build ?? null, environment: body.environment ?? null, payments: body.payments ?? null };
  const expected = (process.env.EXPECT_COMMIT ?? "").trim();
  if (health.status !== 200) throw new Error(`staging preview health is ${health.status}`);
  if (expected && !String(body.build ?? "").startsWith(expected)) throw new Error(`preview build ${body.build} is not the expected ${expected}`);
  if (body.payments !== "test") throw new Error("refusing: the preview is not in test payments mode");
  for (const name of profiles) {
    if (!PROFILES[name]) throw new Error(`unknown profile ${name}`);
    try {
      await (flag === "on" ? reviewOn(name) : reviewOff(name));
    } catch (error) {
      failures.push(`${name}: ${redact(error instanceof Error ? error.message : String(error)).split("\n")[0]}`);
    }
  }
  const leftUsers = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  evidence.syntheticAccountsLeft = (leftUsers.data?.users ?? []).filter((user) => user.email?.startsWith(`campaign-review-${run}-`)).length;
  const cleared = await admin.from("campaign_landing_counts").delete().like("campaign", `review\\_${run}%`).select("campaign");
  evidence.landingRowsRemoved = cleared.error ? (flag === "off" ? "table not present or nothing to remove" : `error: ${cleared.error.message}`) : (cleared.data ?? []).length;
  const leftRows = await admin.from("campaign_landing_counts").select("campaign", { count: "exact", head: true }).like("campaign", `review\\_${run}%`);
  evidence.landingRowsLeft = leftRows.error ? null : leftRows.count;
  if (evidence.syntheticAccountsLeft !== 0) failures.push("synthetic accounts left behind");
  if (flag === "on" && evidence.landingRowsLeft !== 0) failures.push("landing rows left behind");
  exitCode = failures.length === 0 ? 0 : 1;
} catch (error) {
  failures.push(redact(error instanceof Error ? error.message : String(error)).split("\n")[0]);
}
evidence.failures = failures;
evidence.result = exitCode === 0 ? "PASS" : "FAIL";
console.log(redact(JSON.stringify(evidence, null, 2)));
process.exitCode = exitCode;
