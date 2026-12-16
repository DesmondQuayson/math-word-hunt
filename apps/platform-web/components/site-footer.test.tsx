import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/cms/public", () => ({ loadPublishedCmsDocument: vi.fn(async () => null) }));
const navigation = vi.hoisted(() => ({ pathname: "/" as string | null }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));

import { SiteFooter } from "./site-footer";

const original = process.env.MVH_APP_ENVIRONMENT;

beforeEach(() => {
  process.env.MVH_APP_ENVIRONMENT = "production-platform";
});

afterEach(() => {
  cleanup();
  if (original === undefined) delete process.env.MVH_APP_ENVIRONMENT;
  else process.env.MVH_APP_ENVIRONMENT = original;
});

describe("platform footer", () => {
  it("links each product to its public page, in navigation order", async () => {
    render(await SiteFooter());
    const products = within(screen.getByRole("navigation", { name: "Products" })).getAllByRole("link");
    expect(products.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Math Games", "/math-games"],
      ["Online Math Prep", "/online-math-prep"],
      ["Homework PDFs", "/homework-pdfs"],
      ["Quiz PDFs", "/quiz-pdfs"],
      ["About MathNexa", "/about"]
    ]);
  });

  it("sends the cancellation and refund link to the public Terms section, not to sign-in", async () => {
    render(await SiteFooter());
    const legal = within(screen.getByRole("navigation", { name: "Legal" })).getAllByRole("link");
    expect(legal.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
      ["Accessibility", "/accessibility"],
      ["Cancellation and refunds", "/terms#terms-cancellation"]
    ]);
  });

  it("keeps the positioning sentence and describes access to every resource", async () => {
    const { container } = render(await SiteFooter());
    const tagline = container.querySelector(".footer-brand p:not(.brand-name)")?.textContent ?? "";
    // e2e/phase7b allows the word "teacher" only in this exact sentence.
    expect(tagline.startsWith("Teacher-led math resources in one platform. ")).toBe(true);
    expect(tagline).toBe("Teacher-led math resources in one platform. MathNexa stores only the minimum account and subscription data required to provide access to its resources.");
    expect(container.textContent).not.toMatch(/\bPro\b/);
  });

  it("on the homepage, adds the social lines between the contact line and the copyright, with the three verified links", async () => {
    navigation.pathname = "/";
    const { container } = render(await SiteFooter());
    const meta = container.querySelector(".footer-meta")!;
    const social = meta.querySelector(".footer-social")!;
    expect([...meta.children].map((child) => child.className)).toEqual(["footer-attribution", "footer-social", "footer-copyright"]);
    expect([...social.querySelectorAll("p")].map((line) => line.textContent)).toEqual([
      "Follow MathNexa on Facebook and Instagram.",
      "Have you used MathNexa? Leave a review on Facebook."
    ]);
    expect([...social.querySelectorAll("a")].map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Facebook", "https://www.facebook.com/profile.php?id=61593828766863"],
      ["Instagram", "https://www.instagram.com/mathnexa2026/"],
      ["Leave a review on Facebook", "https://www.facebook.com/profile.php?id=61593828766863&sk=reviews"]
    ]);
    // The author, contact and copyright lines are unchanged.
    expect(meta.querySelector(".footer-attribution")?.textContent).toBe("Author: Desmond Quayson · Contact: quaysondesmond@yahoo.com");
    expect(meta.querySelector(".footer-attribution a")?.getAttribute("href")).toBe("mailto:quaysondesmond@yahoo.com");
    expect(meta.querySelector(".footer-copyright")?.textContent).toBe(`© ${new Date().getFullYear()} MathNexa`);
  });

  it("shows the social lines on the homepage only", async () => {
    for (const pathname of ["/pricing", "/about", "/games", "/online-math-prep", null]) {
      navigation.pathname = pathname;
      const { container } = render(await SiteFooter());
      expect(container.querySelector(".footer-social"), String(pathname)).toBeNull();
      expect(container.textContent, String(pathname)).not.toMatch(/Follow MathNexa|Leave a review/);
      cleanup();
    }
    navigation.pathname = "/";
  });
});
