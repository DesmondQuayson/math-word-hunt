import { describe, expect, it } from "vitest";
import { RECOVERY_WINDOW_SECONDS, isRecentRecoverySession } from "./recovery-session";

const now = 1_800_000_000;

describe("isRecentRecoverySession", () => {
  it("accepts a session whose recovery link was used within the window", () => {
    expect(isRecentRecoverySession({ amr: [{ method: "recovery", timestamp: now - 120 }] }, now)).toBe(true);
    expect(isRecentRecoverySession({ amr: [{ method: "recovery", timestamp: now - RECOVERY_WINDOW_SECONDS }] }, now)).toBe(true);
  });

  it("refuses an ordinary password or one-time-code sign-in", () => {
    expect(isRecentRecoverySession({ amr: [{ method: "password", timestamp: now - 5 }] }, now)).toBe(false);
    expect(isRecentRecoverySession({ amr: [{ method: "otp", timestamp: now - 5 }] }, now)).toBe(false);
    expect(isRecentRecoverySession({ amr: ["password"] }, now)).toBe(false);
  });

  it("refuses a recovery session older than the window", () => {
    expect(isRecentRecoverySession({ amr: [{ method: "recovery", timestamp: now - RECOVERY_WINDOW_SECONDS - 1 }] }, now)).toBe(false);
  });

  it("refuses malformed or missing claims", () => {
    expect(isRecentRecoverySession(null, now)).toBe(false);
    expect(isRecentRecoverySession({}, now)).toBe(false);
    expect(isRecentRecoverySession({ amr: "recovery" }, now)).toBe(false);
    expect(isRecentRecoverySession({ amr: [{ method: "recovery" }] }, now)).toBe(false);
    expect(isRecentRecoverySession({ amr: [{ method: "recovery", timestamp: "recent" }] }, now)).toBe(false);
    expect(isRecentRecoverySession({ amr: [{ method: "recovery", timestamp: now + 3600 }] }, now)).toBe(false);
  });

  it("accepts the RFC 8176 string form, which carries no timestamp", () => {
    expect(isRecentRecoverySession({ amr: ["recovery"] }, now)).toBe(true);
  });

  it("accepts recovery alongside other methods (MFA after recovery)", () => {
    expect(isRecentRecoverySession({ amr: [{ method: "totp", timestamp: now - 10 }, { method: "recovery", timestamp: now - 30 }] }, now)).toBe(true);
  });
});
