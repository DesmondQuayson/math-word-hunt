/**
 * Whether a session may set a new password without the current one.
 *
 * MathNexa has exactly one password-change journey: the recovery link. The
 * `/auth/callback` exchange of a recovery code gives the new session an
 * authentication-method (`amr`) entry of `recovery`, stamped with the time the
 * link was used. An ordinary sign-in session has `password` or `otp` instead.
 *
 * Before this check, `updatePasswordAction` accepted any signed-in session, so a
 * borrowed or stolen session could be turned into a permanent takeover by
 * choosing a new password (security debt ON-03). Now the action requires a
 * recovery entry that is recent: a recovery session left signed in for days is
 * not a fresh proof of inbox control.
 *
 * Supabase Auth's own "require current password" setting covers the direct API
 * path (`PUT /auth/v1/user`) that this server-side check cannot see; it exempts
 * recovery sessions in the same way, so the two agree.
 */
export const RECOVERY_WINDOW_SECONDS = 60 * 60;

/** Clock skew tolerated for an entry stamped slightly in the future. */
const FUTURE_SKEW_SECONDS = 60;

type AmrValue = unknown;

function recoveryTimestamps(amr: AmrValue): Array<number | null> {
  if (!Array.isArray(amr)) return [];
  const stamps: Array<number | null> = [];
  for (const entry of amr) {
    // RFC 8176 string form carries no timestamp.
    if (entry === "recovery") stamps.push(null);
    else if (entry && typeof entry === "object" && (entry as { method?: unknown }).method === "recovery") {
      const timestamp = (entry as { timestamp?: unknown }).timestamp;
      // An object entry without a usable timestamp is malformed: not accepted.
      if (typeof timestamp === "number" && Number.isFinite(timestamp)) stamps.push(timestamp);
    }
  }
  return stamps;
}

export function isRecentRecoverySession(claims: { amr?: AmrValue } | null | undefined, nowSeconds: number = Math.floor(Date.now() / 1000)): boolean {
  if (!claims) return false;
  return recoveryTimestamps(claims.amr).some((timestamp) =>
    // The string form is accepted as recovery because Supabase never issues it
    // for any other method; it cannot be bounded in time.
    timestamp === null
      ? true
      : timestamp <= nowSeconds + FUTURE_SKEW_SECONDS && nowSeconds - timestamp <= RECOVERY_WINDOW_SECONDS
  );
}
