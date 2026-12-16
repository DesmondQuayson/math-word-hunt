import { cleanup, render, screen, within } from "@testing-library/react";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ view: null as unknown, checkoutEnabled: true }));
vi.mock("@/lib/game-access/server", () => ({ getGameAccessView: async () => state.view }));
vi.mock("@/app/billing-actions", () => ({ startCheckoutAction: async () => {}, openBillingPortalAction: async () => {} }));
vi.mock("@/lib/billing/consumer-config", () => ({ tryGetConsumerBillingConfiguration: () => ({ checkoutEnabled: state.checkoutEnabled, portalEnabled: true }) }));
vi.mock("@/lib/billing/consumer-service", () => ({ createConsumerBillingRepository: () => ({ getAuthoritativeSubscription: async () => null }) }));
vi.mock("next/navigation", () => ({ redirect: (to: string) => { throw new Error(`redirect:${to}`); }, useRouter: () => ({ refresh() {} }), usePathname: () => "/subscription" }));

import SubscriptionPage from "@/app/subscription/page";

import { TRIAL_OPENS_ITEMS, TrialOpens } from "./trial-opens";

const view = (decision: Record<string, unknown>) => ({
  source: "account",
  context: { status: "active", userId: "user-1", email: "reader@example.test" },
  decision: { allowed: false, state: "none", reason: "checkout-required", nextAction: "start-checkout", accessEndsAt: null, ...decision }
});
const renderPage = async (params: Record<string, string> = {}) => render(await SubscriptionPage({ searchParams: Promise.resolve(params) }));

beforeEach(() => { state.view = view({}); state.checkoutEnabled = true; });
afterEach(cleanup);

describe("what the trial opens", () => {
  it("shows the product picture and the three groups every plan text names, with no price or term of its own", () => {
    const { container } = render(<TrialOpens />);
    const region = screen.getByRole("region", { name: "What your trial opens" });
    expect(within(region).getByRole("img").getAttribute("alt")).toBe("MathNexa Online Math Prep workspace with a graph, working board, and math tools");
    expect(existsSync(join(process.cwd(), "public/media/home/online-math-prep-preview.webp")) || existsSync(join(process.cwd(), "apps/platform-web/public/media/home/online-math-prep-preview.webp"))).toBe(true);
    const text = container.textContent ?? "";
    for (const product of ["Online Math Prep", "Homework PDFs", "Quiz PDFs", "Worksheet Generator", "Math Games"]) expect(text).toContain(product);
    expect(text).toContain("Grades 1–12");
    expect(text).not.toMatch(/\$|free|trial ends|cancel|guarantee|best|official/i);
    expect(within(region).getAllByRole("listitem")).toHaveLength(TRIAL_OPENS_ITEMS.length);
  });
});

describe("the trial step of /subscription", () => {
  it("shows the product before the plan, and the plan before the terms and the two agreements", async () => {
    const { container } = await renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Start your free trial" })).toBeTruthy();
    const headings = screen.getAllByRole("heading").map((heading) => heading.textContent);
    expect(headings).toEqual(["Start your free trial", "Account", "What your trial opens", "Plan", "Before you continue"]);
    // The offer line, the plan card, the terms and both agreements are the approved ones.
    expect(container.querySelector(".onboarding-header .lede")?.textContent?.trim()).toBe("24-hour free trial, then $5.99 USD a month. A card is needed to start, and you won’t be charged if you cancel before the trial ends.");
    expect(container.querySelector(".plan-summary-includes")?.textContent).toBe("One MathNexa subscription includes Math Games, Online Math Prep, Homework PDFs, Quiz PDFs, and Worksheet Generator.");
    expect(container.querySelector(".checkout-key-terms")).toBeTruthy();
    const boxes = screen.getAllByRole("checkbox") as HTMLInputElement[];
    expect(boxes.map((box) => [box.name, box.checked, box.required])).toEqual([["automaticRenewalConsent", false, true], ["subscriptionTermsConsent", false, true]]);
    expect((screen.getByRole("button", { name: "Start free trial" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("keeps the way out to free games and says how to come back", async () => {
    await renderPage();
    expect(screen.getByRole("link", { name: "Go to Home and enjoy free games" }).getAttribute("href")).toBe("/");
    expect(screen.getByText("You can start your free trial later: sign in and choose Subscription in the menu.")).toBeTruthy();
  });

  it("never shows it to an account that already used its trial or already has access", async () => {
    state.view = view({ reason: "subscription-ended", nextAction: "manage-subscription" });
    await renderPage();
    expect(screen.queryByRole("region", { name: "What your trial opens" })).toBeNull();
    cleanup();
    state.view = view({ allowed: true, reason: "subscription-access-active", nextAction: "manage-subscription" });
    await renderPage();
    expect(screen.queryByRole("region", { name: "What your trial opens" })).toBeNull();
  });

  it("still blocks the button when Checkout is not configured for use", async () => {
    state.checkoutEnabled = false;
    await renderPage();
    expect((screen.getByRole("button", { name: "Start free trial" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
