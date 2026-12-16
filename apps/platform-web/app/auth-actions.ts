"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";

import { rememberAdClickForAccount } from "@/lib/analytics/ad-attribution";
import { rememberCampaignForAccount } from "@/lib/analytics/campaign-attribution";
import type { AuthFormState, EmailConfirmationState } from "@/lib/auth/form-state";
import { POST_AUTH_DESTINATION, signUpDestination } from "@/lib/auth/access-intent";
import { getAppBaseUrl, safeInternalRedirect } from "@/lib/auth/safe-redirect";
import { isRecentRecoverySession } from "@/lib/auth/recovery-session";
import { RESEND_COOLDOWN_SECONDS, providerResendWaitSeconds, resendCooldownMessage, resendCooldownRemaining } from "@/lib/email/resend-cooldown";
import { getAuthEmailExperience } from "@/lib/email/server";
import { isProductionPublicMode } from "@/lib/environment/production-public";
import { isProductionPlatformMode } from "@/lib/environment/production-platform";
import { withTimeout } from "@/lib/async/with-timeout";
import { recordAggregateSignal } from "@/lib/operations/server";
import { clearConsumerAuthAttempts, consumeConsumerAuthAttempt, observeFailedSignIn } from "@/lib/auth/rate-limit";
import { recordSecurityEvent } from "@/lib/observability/security-events";
import { clearShowMePass } from "@/lib/showme-access/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const confirmationEmailCookie = "mathnexa-confirmation-email";
const confirmationNextCookie = "mathnexa-confirmation-next";
const confirmationCooldownCookie = "mathnexa-confirmation-resend-after";
const confirmationCookieLifetimeSeconds = 20 * 60;
const resendCooldownSeconds = RESEND_COOLDOWN_SECONDS;
/**
 * Ceiling on the other-session revocation that follows a password change.
 * Generous enough that a healthy provider always finishes, short enough that an
 * unhealthy one cannot hold a password change open.
 */
const REVOCATION_TIMEOUT_MS = 3000;

function confirmationCookieOptions(maxAge = confirmationCookieLifetimeSeconds) {
  return {
    httpOnly: true,
    secure: getAppBaseUrl().startsWith("https://"),
    sameSite: "lax" as const,
    path: "/",
    maxAge
  };
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "your email address";
  return `${local.slice(0, 1)}${"•".repeat(Math.min(Math.max(local.length - 1, 4), 8))}@${domain}`;
}

async function rememberConfirmationRequest(email: string, destination: string, emailJustSent = true) {
  const cookieStore = await cookies();
  const options = confirmationCookieOptions();
  cookieStore.set(confirmationEmailCookie, email, options);
  cookieStore.set(confirmationNextCookie, safeInternalRedirect(destination, POST_AUTH_DESTINATION), options);
  // Sign-up just sent the first confirmation email, and the provider refuses
  // another to the same address for a minute. Starting the countdown here
  // keeps the resend button from offering a request that would be refused.
  // A sign-in attempt sent nothing, so it starts no countdown: the provider's
  // own pacing answer still applies if an email went out moments ago.
  if (!emailJustSent) return;
  cookieStore.set(
    confirmationCooldownCookie,
    String(Math.floor(Date.now() / 1000) + resendCooldownSeconds),
    confirmationCookieOptions(resendCooldownSeconds)
  );
}

/**
 * Supabase Auth answers a password sign-in for an unconfirmed address with
 * `email_not_confirmed`, and only after the password matched; a wrong password
 * gets the same invalid-credentials answer as an unknown address. Telling this
 * person their email still needs confirming therefore reveals nothing to
 * someone who does not already hold the password.
 */
function isEmailNotConfirmed(error: { code?: string; message?: string }): boolean {
  return error.code === "email_not_confirmed" || /email not confirmed/i.test(error.message ?? "");
}

async function confirmationDestination(): Promise<string> {
  const cookieStore = await cookies();
  return safeInternalRedirect(cookieStore.get(confirmationNextCookie)?.value, POST_AUTH_DESTINATION);
}

function field(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "").trim();
}

function validEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPassword(password: string): boolean {
  return password.length >= 8 && password.length <= 128 && /[A-Za-z]/.test(password) && /\d/.test(password);
}

const unavailable: AuthFormState = {
  status: "error",
  message: "Local teacher accounts are not configured. Start the local Supabase stack and use the local platform command."
};

/**
 * Shown when the rate limiter could not be consulted and production therefore
 * refused the attempt rather than proceeding unthrottled.
 *
 * The wording is deliberately incurious: it names no backend, no function, no
 * configuration variable, and it is byte-identical no matter which address was
 * submitted or whether an account exists for it.
 */
const temporarilyUnavailable: AuthFormState = {
  status: "error",
  message: "Authentication is temporarily unavailable. Try again in a few minutes."
};

const prohibitedConsumerFields = [
  "displayName", "schoolLabel", "organization", "role", "grade", "class",
  "roster", "student", "assignment", "progress"
] as const;

export async function signUpAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (isProductionPublicMode()) return unavailable;
  const email = field(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("passwordConfirmation") ?? "");
  const consumerMode = isProductionPlatformMode();
  const displayName = field(formData, "displayName");
  const schoolLabel = field(formData, "schoolLabel");
  const fieldErrors: Record<string, string> = {};
  if (!validEmail(email)) fieldErrors.email = "Enter a valid email address.";
  if (!validPassword(password)) fieldErrors.password = "Use 8 to 128 characters with at least one letter and one number.";
  if (password !== confirmation) fieldErrors.passwordConfirmation = "Passwords must match.";
  if (!consumerMode && (displayName.length < 1 || displayName.length > 80)) fieldErrors.displayName = "Display name must contain 1 to 80 characters.";
  if (consumerMode && prohibitedConsumerFields.some((name) => field(formData, name).length > 0)) {
    return { status: "error", message: "Only email and password are accepted for a MathNexa account." };
  }
  if (schoolLabel.length > 0) fieldErrors.schoolLabel = "School and organization labels are not accepted during the controlled pilot.";
  if (schoolLabel.length > 0) return {
    status: "error",
    message: "School and organization labels are not accepted during the controlled pilot.",
    fieldErrors
  };
  if (Object.keys(fieldErrors).length > 0) return { status: "error", message: "Check the highlighted account information.", fieldErrors };

  const supabase = await createServerSupabaseClient();
  if (!supabase) return unavailable;
  // Caps automated account creation, which otherwise costs us a confirmation
  // email on every request.
  const limit = await consumeConsumerAuthAttempt("sign-up", email);
  if (limit === "unavailable") return temporarilyUnavailable;
  if (limit === "throttled") {
    return { status: "error", message: "Too many account attempts. Wait a few minutes and try again." };
  }
  // A new account that asked for nothing specific continues to the trial step
  // after confirming (lib/auth/access-intent.ts signUpDestination).
  const destination = consumerMode
    ? signUpDestination(safeInternalRedirect(field(formData, "next"), POST_AUTH_DESTINATION))
    : "/teacher";
  const callback = `${getAppBaseUrl()}/auth/callback?next=${encodeURIComponent(destination)}`;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: callback,
      data: consumerMode ? {} : { display_name: displayName }
    }
  });
  if (error) {
    // Keep only a coarse operational signal: never the address, token or raw
    // provider response. A rejected password or database trigger is not an
    // email-delivery failure, and a sending limit is not an SMTP failure.
    const emailPacing = error.code === "over_email_send_rate_limit" || providerResendWaitSeconds(error) !== null;
    const emailFailure = error.code === "email_address_not_authorized" || /error sending (confirmation )?email/i.test(error.message);
    if (emailPacing || emailFailure) {
      await withTimeout(recordAggregateSignal({
        metricKey: "email-confirmation-failure", outcome: emailPacing ? "unavailable" : "failure", source: "email"
      }).catch(() => false), 1000, false);
    }
    return { status: "error", message: "The account could not be created. Check the information and try again." };
  }
  if (consumerMode) {
    await rememberConfirmationRequest(email, destination);
    // A visitor who arrived from a Google ad: keep that click with the new
    // account. Never throws, and changes nothing the form answers with.
    await rememberAdClickForAccount(data?.user?.id, "sign-up");
    // The same for a visitor who arrived from one of MathNexa's own social
    // posts (off unless MVH_CAMPAIGN_ATTRIBUTION=enabled). Never throws.
    await rememberCampaignForAccount(data?.user?.id, "sign-up");
  }
  return {
    status: "success",
    message: getAuthEmailExperience(process.env, consumerMode ? "consumer" : "teacher").signUpResponse,
    confirmation: consumerMode ? { maskedEmail: maskEmail(email), cooldownSeconds: resendCooldownSeconds, origin: "sign-up" } : undefined
  };
}

export async function resendConfirmationAction(
  _previous: EmailConfirmationState,
  _formData?: FormData
): Promise<EmailConfirmationState> {
  void _previous;
  void _formData;
  if (isProductionPublicMode()) return { status: "error", message: "Confirmation delivery is unavailable." };
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: "Confirmation delivery is unavailable. Try again later." };

  const cookieStore = await cookies();
  const now = Math.floor(Date.now() / 1000);
  const cookieRetryAt = cookieStore.get(confirmationCooldownCookie)?.value ?? null;
  const waiting = (remaining: number): EmailConfirmationState => ({ status: "error", message: resendCooldownMessage(remaining), cooldownSeconds: remaining });
  const cookieRemaining = resendCooldownRemaining({ nowSeconds: now, cookieRetryAt });
  if (cookieRemaining > 0) return waiting(cookieRemaining);

  const { data } = await supabase.auth.getUser();
  if (data.user?.email_confirmed_at) {
    return {
      status: "success",
      message: "Email confirmed. Your MathNexa account is ready.",
      destination: await confirmationDestination()
    };
  }
  // The cookie is the visitor's to delete. A signed-in account also carries the
  // provider's own send time, which a refresh or a cleared cookie cannot reset.
  const providerRemaining = resendCooldownRemaining({ nowSeconds: now, confirmationSentAt: data.user?.confirmation_sent_at ?? null });
  if (providerRemaining > 0) {
    cookieStore.set(confirmationCooldownCookie, String(now + providerRemaining), confirmationCookieOptions(providerRemaining));
    return waiting(providerRemaining);
  }
  const email = data.user?.email ?? cookieStore.get(confirmationEmailCookie)?.value;
  if (email && validEmail(email)) {
    // The 60-second cooldown above lives in a cookie, which the caller owns:
    // deleting it resets the wait, so on its own it throttled nothing and this
    // action would send an unbounded number of confirmation emails. The
    // server-side budget is the actual control; the cookie stays because it
    // gives an honest countdown to a legitimate user.
    const limit = await consumeConsumerAuthAttempt("sign-up", email);
    if (limit !== "allowed") {
      return {
        status: "error",
        message: "Another confirmation email could not be sent yet. Wait a few minutes and try again."
      };
    }
  }
  if (!email || !validEmail(email)) {
    return { status: "error", message: "Open your original confirmation email, or sign in to request another message." };
  }
  const destination = await confirmationDestination();
  const result = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: `${getAppBaseUrl()}/auth/callback?next=${encodeURIComponent(destination)}` }
  });
  if (result.error) {
    const providerWait = providerResendWaitSeconds(result.error);
    if (providerWait !== null) {
      // Pacing, not a delivery failure: the previous email was sent. Recorded
      // as 'unavailable' so System Health never reads it as broken email.
      await recordAggregateSignal({ metricKey: "email-confirmation-failure", outcome: "unavailable", source: "email" });
      const remaining = Math.min(providerWait, resendCooldownSeconds);
      cookieStore.set(confirmationCooldownCookie, String(now + remaining), confirmationCookieOptions(remaining));
      return waiting(remaining);
    }
    await recordAggregateSignal({ metricKey: "email-confirmation-failure", outcome: "failure", source: "email" });
    return { status: "error", message: "Another confirmation email could not be sent yet. Wait a moment and try again." };
  }
  cookieStore.set(
    confirmationCooldownCookie,
    String(now + resendCooldownSeconds),
    confirmationCookieOptions(resendCooldownSeconds)
  );
  await recordAggregateSignal({ metricKey: "email-confirmation-success", outcome: "success", source: "email" });
  return {
    status: "success",
    message: "Confirmation email requested. Check your inbox and Spam or Junk folder. If it’s there, mark it as “Not spam”. Use the newest confirmation link.",
    cooldownSeconds: resendCooldownSeconds
  };
}

export async function checkEmailConfirmationAction(
  _previous: EmailConfirmationState,
  _formData?: FormData
): Promise<EmailConfirmationState> {
  void _previous;
  void _formData;
  if (isProductionPublicMode()) return { status: "error", message: "Email confirmation could not be checked." };
  const supabase = await createServerSupabaseClient();
  if (!supabase) return { status: "error", message: "Email confirmation could not be checked. Try again later." };
  const { data, error } = await supabase.auth.getUser();
  if (!data.user) {
    // No session in this browser. Either the link has not been opened yet, or
    // it was opened on another device: confirming there cannot sign this
    // browser in, so offer sign-in instead of repeating "not confirmed".
    const destination = await confirmationDestination();
    return {
      status: "error",
      message: "This browser isn't signed in yet. Open the link in your email on this device, or if you already confirmed on another device, sign in here to continue.",
      signInHref: `/sign-in?next=${destination}`
    };
  }
  if (error || !data.user.email_confirmed_at) {
    return {
      status: "error",
      message: "Your email has not been confirmed yet. Check your inbox and try again."
    };
  }
  const destination = await confirmationDestination();
  const cookieStore = await cookies();
  cookieStore.delete(confirmationEmailCookie);
  cookieStore.delete(confirmationNextCookie);
  cookieStore.delete(confirmationCooldownCookie);
  return {
    status: "success",
    message: "Email confirmed. Your MathNexa account is ready.",
    destination
  };
}

export async function signInAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (isProductionPublicMode()) return unavailable;
  const email = field(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const consumerMode = isProductionPlatformMode();
  if (!validEmail(email) || password.length === 0) {
    return { status: "error", message: "Enter a valid email address and password." };
  }
  const supabase = await createServerSupabaseClient();
  if (!supabase) return unavailable;
  // Consulted before the credential is checked, so a refused caller learns
  // nothing about whether the address exists or the password was close.
  const limit = await consumeConsumerAuthAttempt("sign-in", email);
  if (limit === "unavailable") return temporarilyUnavailable;
  if (limit === "throttled") {
    return { status: "error", message: "Too many sign-in attempts. Wait a few minutes and try again." };
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Detection only. The response is unchanged and still generic; a spike in
    // these is what distinguishes an attack from ordinary forgetfulness.
    await recordSecurityEvent("AUTH_LOGIN_FAILED", { scope: "sign-in" });
    // Spray pressure counts REJECTED credentials, and so must be observed here
    // rather than in the limiter, which runs before the password is checked. A
    // classroom signing in successfully must contribute nothing to it.
    await observeFailedSignIn();
    if (consumerMode && isEmailNotConfirmed(error)) {
      // The password matched, but the address was never confirmed: offer a new
      // confirmation email instead of a dead end. Nothing is sent until the
      // person asks; the resend action keeps its server-side budget.
      const destination = signUpDestination(safeInternalRedirect(field(formData, "next"), POST_AUTH_DESTINATION));
      await rememberConfirmationRequest(email, destination, false);
      return {
        status: "error",
        message: "Your email address is not confirmed yet.",
        confirmation: { maskedEmail: maskEmail(email), cooldownSeconds: 0, origin: "sign-in" }
      };
    }
    return { status: "error", message: "The email or password was not accepted." };
  }
  await clearConsumerAuthAttempts("sign-in", email);
  const destination = consumerMode
    ? safeInternalRedirect(field(formData, "next"), POST_AUTH_DESTINATION)
    : "/teacher";
  redirect(destination);
}

export async function forgotPasswordAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (isProductionPublicMode()) return unavailable;
  const email = field(formData, "email").toLowerCase();
  if (!validEmail(email)) return { status: "error", message: "Enter a valid email address.", fieldErrors: { email: "Enter a valid email address." } };
  const supabase = await createServerSupabaseClient();
  if (!supabase) return unavailable;
  const limit = await consumeConsumerAuthAttempt("password-recovery", email);
  // Refusing outright would tell an attacker their probe was measured, so a
  // throttled recovery returns the same neutral copy an accepted one does.
  // The unavailable case is a different thing — no mail is being sent, and the
  // message is identical for every address, so it reveals nothing either.
  if (limit === "unavailable") return temporarilyUnavailable;
  if (limit === "throttled") {
    return { status: "success", message: getAuthEmailExperience(process.env, isProductionPlatformMode() ? "consumer" : "teacher").recoveryResponse };
  }
  const recovery = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${getAppBaseUrl()}/auth/callback?next=/update-password`
  });
  // A pacing refusal (a second request inside the provider's window) is not a
  // delivery failure; the earlier recovery email was sent.
  const recoveryOutcome = !recovery.error ? "success" : providerResendWaitSeconds(recovery.error) !== null ? "unavailable" : "failure";
  await recordAggregateSignal({ metricKey: recovery.error ? "email-recovery-failure" : "email-recovery-success", outcome: recoveryOutcome, source: "email" });
  return { status: "success", message: getAuthEmailExperience(process.env, isProductionPlatformMode() ? "consumer" : "teacher").recoveryResponse };
}

export async function updatePasswordAction(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (isProductionPublicMode()) return unavailable;
  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("passwordConfirmation") ?? "");
  const fieldErrors: Record<string, string> = {};
  if (!validPassword(password)) fieldErrors.password = "Use 8 to 128 characters with at least one letter and one number.";
  if (password !== confirmation) fieldErrors.passwordConfirmation = "Passwords must match.";
  if (Object.keys(fieldErrors).length > 0) return { status: "error", message: "Check the new password.", fieldErrors };
  const supabase = await createServerSupabaseClient();
  if (!supabase) return unavailable;
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { status: "error", message: "The recovery session is missing or expired. Request a new recovery message." };
  // Only a recovery link may set a new password without the current one, and
  // only for an hour after it was used (ON-03). An ordinary signed-in session,
  // including a borrowed or stolen one, is refused before Supabase is asked.
  const { data: claimsData } = await supabase.auth.getClaims();
  if (!isRecentRecoverySession(claimsData?.claims)) {
    await recordSecurityEvent("AUTHORIZATION_DENIED", { scope: "password-change", reason: "not-recent-recovery" });
    return { status: "error", message: "For your security, a new password needs a recovery message from the last hour. Request a new recovery message." };
  }
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { status: "error", message: "The password could not be updated. Request a new recovery message." };

  // Release the account-target block, if one is in force.
  //
  // The account dimension deliberately covers sign-in only, so that a victim
  // whose budget an attacker has deliberately spent still has recovery as a way
  // back in. Review found that claim was only half true: recovery itself was
  // never blocked, but completing it left the block standing, so the user got a
  // new password and still could not sign in with it. The escape hatch opened
  // onto the same wall.
  //
  // Clearing it here is safe. Reaching this line means holding a live session
  // for the account and having just set its password; an attacker who could do
  // that already controls the account and has no use for a rate limit.
  if (data.user.email) await clearConsumerAuthAttempts("sign-in", data.user.email);

  // Containment, kept alongside the recovery-only check above: the moment a
  // password changes, every other session is signed out, so a session that was
  // open on another device cannot outlive the change.
  //
  // Best-effort AND bounded: a failure here must not strand a user whose
  // password already changed successfully, and neither must a slow provider.
  // Without the timeout this is an unbounded network call sitting on the
  // critical path of a password change — the one journey a user is least able
  // to abandon halfway.
  let otherSessionsRevoked = false;
  try {
    otherSessionsRevoked = await withTimeout(
      supabase.auth.signOut({ scope: "others" }).then((result) => !result.error),
      REVOCATION_TIMEOUT_MS,
      false
    );
  } catch {
    // Session revocation is not the thing the user asked for; do not fail on it.
  }
  // Report what actually happened. Claiming `true` unconditionally — as this
  // did — puts a false statement in a security log, and an incident responder
  // reading "other sessions were revoked" would draw exactly the wrong
  // conclusion about whether a stolen session is still live.
  await recordSecurityEvent("AUTH_PASSWORD_CHANGED", { otherSessionsRevoked });
  redirect("/account?password=updated");
}

export async function signOutAction(): Promise<void> {
  if (isProductionPublicMode()) redirect("/");
  const supabase = await createServerSupabaseClient();
  if (supabase) await supabase.auth.signOut();
  // Signing out also ends this browser's access to ShowMe Math.
  await clearShowMePass();
  redirect("/sign-in?signedOut=1");
}
