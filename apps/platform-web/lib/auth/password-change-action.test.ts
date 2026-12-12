import { beforeEach, describe, expect, it, vi } from "vitest";

import { initialAuthFormState } from "./form-state";

const testState = vi.hoisted(() => ({
  getUser: vi.fn(),
  getClaims: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  security: vi.fn(),
  redirect: vi.fn((path: string) => { throw new Error(`redirect:${path}`); })
}));

vi.mock("next/headers", () => ({ cookies: vi.fn(async () => ({ get: vi.fn(), set: vi.fn(), delete: vi.fn() })) }));
vi.mock("next/navigation", () => ({ redirect: testState.redirect }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(async () => ({
    auth: { getUser: testState.getUser, getClaims: testState.getClaims, updateUser: testState.updateUser, signOut: testState.signOut }
  }))
}));
vi.mock("@/lib/environment/production-public", () => ({ isProductionPublicMode: () => false }));
vi.mock("@/lib/environment/production-platform", () => ({ isProductionPlatformMode: () => true }));
vi.mock("@/lib/operations/server", () => ({ recordAggregateSignal: vi.fn() }));
vi.mock("@/lib/observability/security-events", () => ({ recordSecurityEvent: testState.security }));
vi.mock("@/lib/auth/rate-limit", () => ({
  consumeConsumerAuthAttempt: vi.fn(),
  clearConsumerAuthAttempts: vi.fn(),
  observeFailedSignIn: vi.fn()
}));

import { updatePasswordAction } from "@/app/auth-actions";

const now = () => Math.floor(Date.now() / 1000);
function form(password = "NewSynthetic42") {
  const data = new FormData();
  data.set("password", password);
  data.set("passwordConfirmation", password);
  return data;
}

beforeEach(() => {
  testState.getUser.mockReset().mockResolvedValue({ data: { user: { id: "u1", email: "person@example.test" } }, error: null });
  testState.getClaims.mockReset();
  testState.updateUser.mockReset().mockResolvedValue({ error: null });
  testState.signOut.mockReset().mockResolvedValue({ error: null });
  testState.security.mockReset().mockResolvedValue(undefined);
  testState.redirect.mockClear();
});

describe("updatePasswordAction (ON-03)", () => {
  it("refuses an ordinary signed-in session without calling Supabase to change the password", async () => {
    testState.getClaims.mockResolvedValue({ data: { claims: { amr: [{ method: "password", timestamp: now() - 30 }] } }, error: null });
    const result = await updatePasswordAction(initialAuthFormState, form());
    expect(result.status).toBe("error");
    expect(result.message).toMatch(/recovery message/i);
    expect(testState.updateUser).not.toHaveBeenCalled();
    expect(testState.security).toHaveBeenCalledWith("AUTHORIZATION_DENIED", { scope: "password-change", reason: "not-recent-recovery" });
  });

  it("refuses a recovery session older than one hour", async () => {
    testState.getClaims.mockResolvedValue({ data: { claims: { amr: [{ method: "recovery", timestamp: now() - 3700 }] } }, error: null });
    const result = await updatePasswordAction(initialAuthFormState, form());
    expect(result.status).toBe("error");
    expect(testState.updateUser).not.toHaveBeenCalled();
  });

  it("refuses when the claims cannot be read", async () => {
    testState.getClaims.mockResolvedValue({ data: null, error: new Error("unavailable") });
    const result = await updatePasswordAction(initialAuthFormState, form());
    expect(result.status).toBe("error");
    expect(testState.updateUser).not.toHaveBeenCalled();
  });

  it("lets a fresh recovery session set the password, then signs out other sessions", async () => {
    testState.getClaims.mockResolvedValue({ data: { claims: { amr: [{ method: "recovery", timestamp: now() - 60 }] } }, error: null });
    await expect(updatePasswordAction(initialAuthFormState, form())).rejects.toThrow("redirect:/account?password=updated");
    expect(testState.updateUser).toHaveBeenCalledWith({ password: "NewSynthetic42" });
    expect(testState.signOut).toHaveBeenCalledWith({ scope: "others" });
    expect(testState.security).toHaveBeenCalledWith("AUTH_PASSWORD_CHANGED", { otherSessionsRevoked: true });
  });
});
