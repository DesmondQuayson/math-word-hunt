// Mobile + desktop staging check of a publication candidate on its Vercel preview.
// Uses the existing confined bypass (cookie only; the secret is sent once, never logged).
// Usage: node scripts/seo/publish/staging-check.mjs <preview-origin> <publish-plan.json> <out-dir>
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createProtectionBypass } from "../../vercel-protection-bypass.mjs";

export const VIEWPORTS = [
  { name: "mobile", options: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1" } },
  { name: "desktop", options: { viewport: { width: 1366, height: 900 } } }
];
// Pages whose presence proves the change did not break shared layout or navigation.
export const REGRESSION_PATHS = ["/", "/about", "/online-math-prep"];

export function evaluate(results, expected) {
  const failures = [];
  for (const r of results) {
    if (r.status !== 200) failures.push(`${r.viewport}${r.path}:status-${r.status}`);
    if (!r.h1) failures.push(`${r.viewport}${r.path}:no-h1`);
    if (r.overflowPx > 1) failures.push(`${r.viewport}${r.path}:horizontal-overflow-${r.overflowPx}`);
    if (r.consoleErrors > 0) failures.push(`${r.viewport}${r.path}:console-errors-${r.consoleErrors}`);
  }
  for (const e of expected) for (const v of VIEWPORTS.map((x) => x.name)) {
    const r = results.find((x) => x.viewport === v && x.path === e.path);
    if (!r?.textVisible?.includes(e.text)) failures.push(`${v}${e.path}:new-copy-not-visible`);
  }
  return failures;
}

async function unlockStagingGate(context, origin, token) {
  if (!token) return;
  const response = await context.request.post(`${origin}/api/internal/staging-access/bootstrap`, { headers: { Authorization: `Bearer ${token}` }, maxRedirects: 0 });
  if (![200, 204, 302, 303].includes(response.status())) throw new Error(`staging-gate-unlock-${response.status()}`);
}

export async function run(origin, plan, outDir) {
  const secret = (process.env.VERCEL_AUTOMATION_BYPASS_SECRET ?? "").trim();
  const token = (process.env.MVH_STAGING_ACCESS_TOKEN ?? "").trim();
  if (!/^https:\/\/mathnexa-platform-staging-[a-z0-9-]+\.vercel\.app$/.test(origin)) throw new Error("staging-origin-not-allowed");
  const protection = createProtectionBypass({ origin, secret });
  if (!protection.enabled) throw new Error("staging-bypass-unavailable");
  await mkdir(outDir, { recursive: true });
  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch();
  const results = [];
  try {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext(vp.options);
      await protection.install(context, { unlock: token ? (ctx) => unlockStagingGate(ctx, origin, token) : undefined });
      for (const path of REGRESSION_PATHS) {
        const page = await context.newPage();
        // Vercel Web Analytics serves its script only on production; on previews its proxied
        // path (/<16-hex>/script.js) 404s on every page. That one path is the only exclusion.
        const previewAnalytics = /\/[a-f0-9]{16}\/script\.js$/;
        let consoleErrors = 0; const consoleMessages = [];
        page.on("response", (r) => { if (r.status() >= 400 && new URL(r.url()).origin === origin && !previewAnalytics.test(new URL(r.url()).pathname)) { consoleErrors++; consoleMessages.push(`HTTP ${r.status()} ${new URL(r.url()).pathname}`); } });
        page.on("console", (m) => { const t = m.text(); if (m.type() === "error" && !/^Failed to load resource/.test(t) && !(/Refused to execute script/.test(t) && /\/[a-f0-9]{16}\/script\.js/.test(t)) && !/googletagmanager|google-analytics|vercel-insights|_vercel\/insights/i.test(t)) { consoleErrors++; consoleMessages.push(t.replace(/[A-Za-z0-9_-]{24,}/g, "[redacted]").slice(0, 200)); } });
        const response = await page.goto(`${origin}${path}`, { waitUntil: "load", timeout: 60000 });
        await page.waitForTimeout(2000);
        const info = await page.evaluate(() => ({ h1: !!document.querySelector("h1"), overflowPx: document.documentElement.scrollWidth - window.innerWidth, text: document.querySelector("main")?.innerText ?? "" }));
        const wanted = plan.expected.filter((e) => e.path === path).map((e) => e.text);
        const visible = [];
        for (const text of wanted) if (await page.getByText(text, { exact: false }).first().isVisible().catch(() => false)) visible.push(text);
        await page.screenshot({ path: join(outDir, `${vp.name}${path === "/" ? "-home" : path.replaceAll("/", "-")}.png`), fullPage: true });
        results.push({ viewport: vp.name, path, status: response?.status() ?? 0, h1: info.h1, overflowPx: info.overflowPx, consoleErrors, consoleMessages, textVisible: visible });
        await page.close();
      }
      await context.close();
    }
  } finally { await browser.close(); }
  const failures = evaluate(results, plan.expected);
  const report = { checkedAt: new Date().toISOString(), origin, draftSha256: plan.draftSha256, results, failures, pass: failures.length === 0 };
  await writeFile(join(outDir, "staging-report.json"), JSON.stringify(report, null, 2));
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [origin, planPath, outDir = "staging-evidence"] = process.argv.slice(2);
  run(origin, JSON.parse(await readFile(planPath, "utf8")), outDir)
    .then((r) => { console.log(JSON.stringify({ pass: r.pass, failures: r.failures })); if (!r.pass) process.exitCode = 1; })
    .catch((e) => { console.error(`STAGING_CHECK_STOPPED ${String(e.message).replace(/[A-Za-z0-9_-]{24,}/g, "[redacted]")}`); process.exitCode = 1; });
}
