import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";
import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";

import { enhanceCanonicalGameHtml } from "../../apps/platform-web/lib/game-access/canonical-runtime-enhancements";

const url = process.env.SUPABASE_TEST_URL ?? "";
const publicKey = process.env.SUPABASE_TEST_PUBLISHABLE_KEY ?? "";
const secretKey = process.env.SUPABASE_TEST_SECRET_KEY ?? "";
const run = `phase7b-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
const email = `${run}-account@example.test`;
const forgedEmail = `${run}-forged@example.test`;
const signupEmail = `${run}-signup@example.test`;
const password = "SyntheticAdult42!";
let admin: SupabaseClient;
let accountUser: User;
let signupUser: User | undefined;

async function signIn(page: Page) {
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(email);
  await page.locator("input[name=\"password\"]").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  // b13ce5e: a completed sign-in lands on Home (POST_AUTH_DESTINATION), not the account page.
  await expect(page).toHaveURL("/");
  // The Supabase session cookies are HttpOnly: no page script (a tag manager tag, injected code)
  // can read the access or refresh token.
  const authCookies = (await page.context().cookies()).filter((cookie) => /^sb-.+-auth-token/.test(cookie.name));
  expect(authCookies.length).toBeGreaterThan(0);
  expect(authCookies.every((cookie) => cookie.httpOnly && cookie.sameSite === "Lax")).toBe(true);
  expect(await page.evaluate(() => document.cookie)).not.toMatch(/sb-.+-auth-token/);
}

test.beforeAll(async () => {
  expect(url).toMatch(/^http:\/\/127\.0\.0\.1:/);
  admin = createClient(url, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const result = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      display_name: "Forged Teacher",
      role: "teacher",
      school_or_organization_label: "Forged School",
      progress: 100
    }
  });
  if (result.error || !result.data.user) throw result.error ?? new Error("Synthetic consumer account was not created.");
  accountUser = result.data.user;
});

test.afterAll(async () => {
  if (accountUser) {
    const deleted = await admin.auth.admin.deleteUser(accountUser.id);
    if (deleted.error) throw deleted.error;
  }
  const usersBeforeCleanup = await admin.auth.admin.listUsers();
  signupUser = signupUser ?? usersBeforeCleanup.data.users.find((user) => user.email === signupEmail);
  if (signupUser) {
    const deleted = await admin.auth.admin.deleteUser(signupUser.id);
    if (deleted.error) throw deleted.error;
  }
  const users = await admin.auth.admin.listUsers();
  expect(users.data.users.filter((user) => [email, forgedEmail, signupEmail].includes(user.email ?? ""))).toHaveLength(0);
  for (const [table, column] of [
    ["consumer_accounts", "user_id"],
    ["consumer_game_entitlements", "user_id"],
    ["consumer_account_deletion_requests", "owner_user_id"],
    ["teacher_profiles", "user_id"],
    ["teacher_classes", "owner_teacher_id"],
    ["teacher_activities", "owner_teacher_id"]
  ] as const) {
    expect((await admin.from(table).select(column, { count: "exact", head: true }).eq(column, accountUser.id)).count).toBe(0);
  }
});

test("public consumer pages state the exact product and minimum-data boundary", async ({ page }) => {
  for (const path of ["/", "/pricing", "/help", "/privacy", "/terms", "/sign-up", "/sign-in", "/forgot-password"]) {
    await page.goto(path);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByRole("banner").getByLabel("MathNexa home")).toBeVisible();
    await expect(page.getByText("Teacher Pro", { exact: false })).toHaveCount(0);
  }
  // Public since the 2026-11 funnel fixes: the plan is readable before any
  // account exists, and nothing on it can start Checkout.
  await page.goto("/pricing");
  await expect(page).toHaveURL("/pricing");
  await expect(page.getByRole("heading", { level: 1, name: "$5.99 USD per month" })).toBeVisible();
  await expect(page.getByText("24-hour free trial", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Start free trial" })).toHaveAttribute("href", "/sign-up?next=/subscription");
  await expect(page.getByRole("main").getByRole("checkbox")).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("signup collects only account credentials and rejects forged profile data", async ({ page }) => {
  await page.goto("/sign-up");
  await expect(page.getByLabel(/display name/i)).toHaveCount(0);
  await expect(page.getByLabel(/school|organization|grade|class|student|progress/i)).toHaveCount(0);
  await page.getByLabel("Email address").fill(forgedEmail);
  await page.locator("#signup-password").fill(password);
  await page.locator("#signup-password-confirmation").fill(password);
  // /sign-up also renders the Authorize Code form (7d02b7e); forge fields into the account form itself.
  await page.locator("form").filter({ has: page.locator("#signup-password") }).evaluate((form) => {
    for (const [name, value] of [["displayName", "Forged Teacher"], ["organization", "Forged School"], ["progress", "100"]]) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value;
      form.append(input);
    }
  });
  // /sign-up with no destination is the trial onboarding since 2026-11; account creation is unchanged.
  await page.getByRole("button", { name: /^(Create account|Start free trial)$/ }).click();
  await expect(page.getByText(/Only email and password are accepted/)).toBeVisible();
  const users = await admin.auth.admin.listUsers();
  expect(users.data.users.some((user) => user.email === forgedEmail)).toBe(false);
});

test("general account signup requires confirmation and recovery stays generic", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Email address").fill(signupEmail);
  await page.locator("#signup-password").fill(password);
  await page.locator("#signup-password-confirmation").fill(password);
  await page.getByRole("button", { name: /^(Create account|Start free trial)$/ }).click();
  const confirmationDialog = page.getByRole("dialog", { name: "Check your email" });
  await expect(confirmationDialog).toBeVisible();
  await expect(confirmationDialog.getByText(/Open the email and select “Confirm email”/)).toBeVisible();
  await expect(confirmationDialog.getByText(/Check your Spam or Junk folder/)).toBeVisible();
  await expect(confirmationDialog.getByText(/mark it as “Not spam”/)).toBeVisible();
  // Sign-up just sent the first email and the provider refuses another for a
  // minute, so the resend button starts counting down at once (production
  // recorded a refused resend seven seconds after a sign-up).
  const resend = confirmationDialog.getByRole("button", { name: /^Resend available in \d+s$/ });
  await expect(resend).toBeDisabled();
  await expect(resend).toHaveAttribute("aria-describedby", "confirmation-dialog-cooldown");
  await expect(confirmationDialog.locator("#confirmation-dialog-cooldown")).toHaveText("You can request another email in 60 seconds.");
  await expect(confirmationDialog.locator("#confirmation-dialog-cooldown")).toHaveAttribute("aria-live", "polite");
  await confirmationDialog.getByRole("button", { name: "I've confirmed my email" }).click();
  // No session in this browser yet: the link may have been opened on another device, so sign-in is offered.
  await expect(confirmationDialog.getByText(/This browser isn't signed in yet\..*sign in here to continue\./)).toBeVisible();
  await expect(confirmationDialog.getByRole("link", { name: "Sign in to continue" })).toHaveAttribute("href", "/sign-in?next=/subscription");
  const users = await admin.auth.admin.listUsers();
  signupUser = users.data.users.find((user) => user.email === signupEmail);
  expect(signupUser).toBeDefined();
  expect(signupUser?.email_confirmed_at).toBeFalsy();
  expect((await admin.from("consumer_accounts").select("email_confirmed_at").eq("user_id", signupUser!.id).single()).data?.email_confirmed_at).toBeNull();
  expect((await admin.from("teacher_profiles").select("user_id", { count: "exact", head: true }).eq("user_id", signupUser!.id)).count).toBe(0);

  // A wrong password for the unconfirmed account gets the one generic answer (no enumeration)...
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(signupEmail);
  await page.locator("input[name=\"password\"]").fill(`${password}x`);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/email or password was not accepted/i)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // ...and the right password is offered a new confirmation email instead of a dead end.
  await page.goto("/sign-in");
  await page.getByLabel("Email address").fill(signupEmail);
  await page.locator("input[name=\"password\"]").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  const confirmFirst = page.getByRole("dialog", { name: "Confirm your email first" });
  await expect(confirmFirst).toBeVisible();
  await expect(confirmFirst.getByText(/isn’t confirmed yet/)).toBeVisible();
  await expect(page.getByText("Your email address is not confirmed yet.")).toBeAttached();
  await expect(confirmFirst.getByRole("button", { name: /^(Resend confirmation email|Resend available in \d+s)$/ })).toBeVisible();
  await confirmFirst.getByRole("button", { name: "Continue browsing" }).click();

  await page.goto("/forgot-password");
  await page.getByLabel("Email address").fill(`${run}-unknown@example.test`);
  await page.getByRole("button", { name: "Send recovery message" }).click();
  await expect(page.getByText(/^If that account exists,/)).toBeVisible();
  // Page-wide audience check; only the site footer's positioning line (48ec054) may name teachers.
  await expect(page.getByText(/teacher|pilot/i).filter({ hasNotText: "Teacher-led math resources in one platform." })).toHaveCount(0);
  await expect(page.getByText(/If that teacher account exists/i)).toHaveCount(0);
});

test("consumer provisioning ignores forged educational metadata", async () => {
  expect((await admin.from("consumer_accounts").select("user_id, account_status, trial_redeemed_at").eq("user_id", accountUser.id).single()).data).toMatchObject({
    user_id: accountUser.id,
    account_status: "active",
    trial_redeemed_at: null
  });
  expect((await admin.from("teacher_profiles").select("user_id", { count: "exact", head: true }).eq("user_id", accountUser.id)).count).toBe(0);
  expect((await admin.from("teacher_classes").select("id", { count: "exact", head: true }).eq("owner_teacher_id", accountUser.id)).count).toBe(0);
  expect((await admin.from("teacher_activities").select("id", { count: "exact", head: true }).eq("owner_teacher_id", accountUser.id)).count).toBe(0);
});

test("signed-out authenticated routes redirect and protected assets deny", async ({ page, request }) => {
  for (const path of ["/account", "/subscription"]) {
    await page.goto(path);
    await expect(page).toHaveURL(`/access?next=${path}`);
  }
  await page.goto("/game-access");
  await expect(page).toHaveURL(/\/sign-in\?next=\/game-access$/);
  await page.goto("/play");
  await expect(page).toHaveURL(/\/access\?next=\/games$/);
  const index = await request.get("/game/runtime/index.html");
  expect(index.status()).toBe(401);
  expect(await index.json()).toMatchObject({ error: "game-access-denied", reason: "authentication-required" });
});

test("restricted and Phase 7C billing routes fail closed", async ({ page, request }) => {
  for (const path of ["/teacher", "/classes", "/assignments", "/pilot", "/invitations", "/organization", "/student", "/admin", "/checkout/success", "/billing/portal"]) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(404);
    expect(new URL(page.url()).pathname, path).toBe(path);
    await expect(page.getByRole("heading", { name: "This feature has not launched" })).toBeVisible();
  }
  const billing = await request.post("/api/billing/checkout");
  expect(billing.status()).toBe(404);
  expect(await billing.json()).toEqual({ error: "not-found" });
});

test("server denies forged browser entitlement and shows checkout-required state", async ({ page, context }) => {
  await context.addCookies([{ name: "game_access", value: "active", url: "http://127.0.0.1:3000" }]);
  await page.addInitScript(() => {
    localStorage.setItem("gameAccess", "active");
    localStorage.setItem("trialEndsAt", "2099-01-01T00:00:00.000Z");
  });
  await signIn(page);
  await page.goto("/game-access?entitlement=active&trialEndsAt=2099-01-01");
  await expect(page.locator("strong").filter({ hasText: "Subscription setup required" })).toBeVisible();
  // 4728e34 renamed the launch link to "Play now"; it renders only when access is allowed.
  await expect(page.getByRole("link", { name: "Play now", exact: true })).toHaveCount(0);
  const denied = await page.request.get("/game/runtime/index.html");
  expect(denied.status()).toBe(401);
  expect(await denied.json()).toMatchObject({ error: "game-access-denied", reason: "checkout-required" });
  await page.goto("/subscription");
  await expect(page.getByText(/Checkout is not active/)).toBeVisible();
  await page.goto("/account");
  await expect(page.getByTestId("consumer-account-summary")).toContainText("Not yet redeemed");
  await expect(page.getByLabel(/school|organization|class|student|progress/i)).toHaveCount(0);
});

test("browser roles cannot write a trial or entitlement", async () => {
  const browser = createClient(url, publicKey, { auth: { persistSession: false } });
  expect((await browser.auth.signInWithPassword({ email, password })).error).toBeNull();
  expect((await browser.from("consumer_accounts").update({ trial_redeemed_at: "2099-01-01T00:00:00.000Z" }).eq("user_id", accountUser.id)).error).not.toBeNull();
  expect((await browser.from("consumer_game_entitlements").insert({ user_id: accountUser.id, entitlement_state: "subscription-active", current_period_ends_at: "2099-01-01T00:00:00.000Z" })).error).not.toBeNull();
});

test("server-authenticated exact 24-hour trial unlocks only protected canonical assets", async ({ page }) => {
  const startsAt = new Date();
  const endsAt = new Date(startsAt.getTime() + 24 * 60 * 60 * 1000);
  const account = await admin.from("consumer_accounts").update({ trial_redeemed_at: startsAt.toISOString() }).eq("user_id", accountUser.id);
  if (account.error) throw account.error;
  const entitlement = await admin.from("consumer_game_entitlements").insert({
    user_id: accountUser.id,
    entitlement_state: "trial-active",
    trial_started_at: startsAt.toISOString(),
    trial_ends_at: endsAt.toISOString()
  });
  if (entitlement.error) throw entitlement.error;

  await signIn(page);
  await page.goto("/play?access=active");
  // 04dda34: the launch URL always carries the runtime generation stamp.
  await expect(page).toHaveURL(/\/game\/runtime\/index\.html\?launch=[0-9a-f]{7,40}$/);
  await expect(page.locator("body")).not.toContainText(/Protected Game Gateway|Game access verified|Launch authorized|Launch MathNexa game/i);

  const index = await page.request.get("/game/runtime/index.html");
  const vocab = await page.request.get("/game/runtime/vocab.js");
  expect(index.status()).toBe(200);
  expect(vocab.status()).toBe(200);
  expect(index.headers()["cache-control"]).toContain("private, no-store");
  expect(vocab.headers()["cache-control"]).toContain("private, no-store");
  // e7be71e: the route serves the pinned canonical document plus the reviewed enhancements, byte for byte.
  const canonicalIndex = readFileSync(resolve("docs/index.html"));
  expect(createHash("sha256").update(canonicalIndex).digest("hex")).toBe("7f00ed6789a2faf23b90e96c3dfdee0167aced87beb08dabf10b89c3e72c9fc5");
  expect(Buffer.compare(await index.body(), enhanceCanonicalGameHtml(canonicalIndex))).toBe(0);
  expect(createHash("sha256").update(await vocab.body()).digest("hex")).toBe("caeb8fbb590fffd8cbc169f88f174a38c26de2d16a7e1b0c1cf5e83ac9f01c46");
  expect((await page.request.get("/game/runtime/index-v6-backup.html")).status()).toBe(404);
});

test("consumer identity and access states retain accessible interaction", async ({ page }) => {
  for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }, { width: 768, height: 1024 }, { width: 1920, height: 1080 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/sign-up");
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByLabel("Email address")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
  await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
  await page.goto("/sign-in");
  const emailField = page.getByLabel("Email address");
  await emailField.focus();
  await expect(emailField).toBeFocused();
  await signIn(page);
  await page.goto("/account");
  await expect(page.locator("h1")).toHaveCount(1);
  await page.getByRole("button", { name: "Open account menu" }).click();
  await expect(page.getByRole("navigation", { name: "Account navigation" }).getByRole("button", { name: "Sign out" })).toBeVisible();
  await page.goto("/game-access");
  await expect(page.locator("[aria-live]")).toHaveCount(1);
  // That live region is Next's route announcer; the app's own status must be announced too.
  // 6837607 renamed the page's status from "Game-access status" to "Access status" (a subscription opens every
  // MathNexa resource, not only games) without updating this assertion.
  await expect(page.getByRole("status", { name: "Access status" })).toHaveCount(1);
});

// ON-03: a password can be set only from a fresh recovery link. An ordinary
// signed-in session (a borrowed or stolen one) is refused, and the real
// recovery journey still works end to end through the local mail catcher.
test("only a fresh recovery link may set a new password", async ({ page, browser }) => {
  const mailApi = process.env.SUPABASE_TEST_MAIL_URL ?? "http://127.0.0.1:55324";
  const recoveryEmail = `${run}-recovery@example.test`;
  const newPassword = "SyntheticReset42!";
  const created = await admin.auth.admin.createUser({ email: recoveryEmail, password, email_confirm: true });
  if (created.error || !created.data.user) throw created.error ?? new Error("Synthetic recovery account was not created.");
  const recoveryUser = created.data.user;
  const anon = createClient(url, publicKey, { auth: { autoRefreshToken: false, persistSession: false } });
  try {
    // 1. Signed in with a password: /update-password refuses and the password is unchanged.
    await page.goto("/sign-in");
    await page.getByLabel("Email address").fill(recoveryEmail);
    await page.locator("input[name=\"password\"]").fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL("/");
    await page.goto("/update-password");
    await page.locator("#new-password").fill(newPassword);
    await page.locator("#new-password-confirmation").fill(newPassword);
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page.getByText(/needs a recovery message from the last hour/)).toBeVisible();
    expect((await anon.auth.signInWithPassword({ email: recoveryEmail, password })).error).toBeNull();

    // 2. The recovery link, opened in a fresh browser, sets the new password.
    const context = await browser.newContext({ baseURL: "http://127.0.0.1:3000" });
    const recoveryPage = await context.newPage();
    const before = Date.now();
    await recoveryPage.goto("/forgot-password");
    await recoveryPage.getByLabel("Email address").fill(recoveryEmail);
    await recoveryPage.getByRole("button", { name: "Send recovery message" }).click();
    await expect(recoveryPage.getByText(/^If that account exists,/)).toBeVisible();
    let link = "";
    await expect.poll(async () => {
      const list = await (await fetch(`${mailApi}/api/v1/search?query=${encodeURIComponent(`to:${recoveryEmail}`)}`)).json() as { messages?: Array<{ ID: string; Created: string }> };
      const message = list.messages?.find((item) => Date.parse(item.Created) >= before - 5000);
      if (!message) return "";
      const full = await (await fetch(`${mailApi}/api/v1/message/${message.ID}`)).json() as { HTML?: string; Text?: string };
      link = ((full.HTML ?? "") + (full.Text ?? "")).match(/https?:\/\/[^\s"'<>]+\/auth\/v1\/verify\?[^\s"'<>]+/)?.[0]?.replace(/&amp;/g, "&") ?? "";
      return link;
    }, { timeout: 20_000 }).not.toBe("");
    await recoveryPage.goto(link);
    await expect(recoveryPage).toHaveURL(/\/update-password$/);
    // The Next dev server reports request.url as localhost, so the callback's
    // redirect leaves 127.0.0.1, where it set the session cookie. Production
    // serves one host; come back to the cookie's host before submitting.
    await recoveryPage.goto("/update-password");
    await recoveryPage.locator("#new-password").fill(newPassword);
    await recoveryPage.locator("#new-password-confirmation").fill(newPassword);
    await recoveryPage.getByRole("button", { name: "Update password" }).click();
    await expect(recoveryPage).toHaveURL(/\/account\?password=updated$/);
    expect((await anon.auth.signInWithPassword({ email: recoveryEmail, password: newPassword })).error).toBeNull();
    expect((await anon.auth.signInWithPassword({ email: recoveryEmail, password })).error).not.toBeNull();

    // 3. The used link cannot be replayed into a second change.
    await recoveryPage.goto(link);
    await expect(recoveryPage).not.toHaveURL(/\/update-password$/);
    await context.close();
  } finally {
    const deleted = await admin.auth.admin.deleteUser(recoveryUser.id);
    if (deleted.error) throw deleted.error;
  }
});
