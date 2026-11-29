import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { Ga4PublicAnalytics } from "./ga4-public-analytics";
const route = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.pathname }));
afterEach(cleanup);
describe("GA4 navigation isolation", () => {
  it("does not render live measurement on a candidate or preview hostname", () => {
    route.pathname = "/help";
    const view = render(createElement(Ga4PublicAnalytics, { live: true }));
    expect(view.container.querySelector("iframe")).toBeNull();
  });
  it("destroys the public runtime when navigating to a protected page and creates a fresh one on return", () => {
    route.pathname = "/homework-pdfs";
    const view = render(createElement(Ga4PublicAnalytics));
    const initial = view.container.querySelector("iframe")!;
    expect(initial.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(initial.getAttribute("src")).toBe("/analytics/public-pageview?page=%2Fhomework-pdfs");
    for (const path of ["/sign-in", "/subscription", "/account", "/admin", "/games/one/play"]) {
      route.pathname = path;
      view.rerender(createElement(Ga4PublicAnalytics));
      expect(view.container.querySelector("iframe")).toBeNull();
    }
    route.pathname = "/help";
    view.rerender(createElement(Ga4PublicAnalytics));
    const next = view.container.querySelector("iframe")!;
    expect(next).not.toBe(initial);
    expect(next.getAttribute("src")).toBe("/analytics/public-pageview?page=%2Fhelp");
  });
});
