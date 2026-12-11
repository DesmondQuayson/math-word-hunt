import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

import { expect, test } from "@playwright/test";

// The homepage grade selector with twelve keys (Grades 1 to 12, since ShowMe
// v1.2.29): in order, on the pass route, laid out in whole rows (two columns
// on the narrowest phones, three otherwise), never clipped, overlapping or
// scrolling sideways, every key at least 44 px in both directions with its
// label on one line. HOMEPAGE_GRADES_SCREENSHOT_DIR, when set, receives a
// picture of the selector at each width for review.

const WIDTHS = [
  { width: 320, height: 720, columns: 2 },
  { width: 390, height: 844, columns: 3 },
  { width: 768, height: 1024, columns: 3 },
  { width: 1366, height: 768, columns: 3 }
] as const;
const GRADES = Array.from({ length: 12 }, (_, index) => index + 1);
const SCREENSHOT_DIR = process.env.HOMEPAGE_GRADES_SCREENSHOT_DIR;

for (const { width, height, columns } of WIDTHS) {
  test(`grade selector at ${width} px: twelve keys in ${columns} columns, whole rows, no overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);
    const picker = page.getByRole("navigation", { name: "Select your grade to start learning" });
    await expect(picker).toBeVisible();
    const keys = picker.getByRole("link");
    await expect(keys).toHaveCount(12);
    expect(await keys.evaluateAll((links) => links.map((link) => [link.textContent, link.getAttribute("href")]))).toEqual(
      GRADES.map((grade) => [`Grade ${grade}`, `/map-prep/pass?to=/grades/${grade}`])
    );

    const layout = await keys.evaluateAll((links) => links.map((link) => {
      const box = link.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(link);
      const lines = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
      return { left: box.left, top: Math.round(box.top), right: box.right, bottom: box.bottom, width: box.width, height: box.height, lines, scrollWidth: link.scrollWidth, clientWidth: link.clientWidth };
    }));
    const rows = [...new Set(layout.map((key) => key.top))];
    expect(rows, "rows").toHaveLength(12 / columns);
    for (const top of rows) expect(layout.filter((key) => key.top === top), `row at ${top}`).toHaveLength(columns);
    // Reading order runs across each row, then down.
    layout.forEach((key, index) => {
      expect(key.top, `Grade ${index + 1} row`).toBe(rows[Math.floor(index / columns)]);
      if (index % columns > 0) expect(key.left, `Grade ${index + 1} column`).toBeGreaterThan(layout[index - 1]!.right);
    });
    layout.forEach((key, index) => {
      const name = `Grade ${index + 1}`;
      expect(key.width, `${name} width`).toBeGreaterThanOrEqual(44);
      expect(key.height, `${name} height`).toBeGreaterThanOrEqual(44);
      expect(key.lines, `${name} label on one line`).toBe(1);
      expect(key.scrollWidth, `${name} not clipped`).toBeLessThanOrEqual(key.clientWidth);
      expect(key.left, `${name} inside the viewport`).toBeGreaterThanOrEqual(0);
      expect(key.right, `${name} inside the viewport`).toBeLessThanOrEqual(width);
    });
    // No sideways scrolling anywhere on the page.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    if (SCREENSHOT_DIR) {
      mkdirSync(SCREENSHOT_DIR, { recursive: true });
      await picker.scrollIntoViewIfNeeded();
      await picker.screenshot({ path: resolve(SCREENSHOT_DIR, `grade-selector-${width}.png`), animations: "disabled" });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: resolve(SCREENSHOT_DIR, `homepage-hero-${width}.png`), animations: "disabled" });
    }
  });
}
