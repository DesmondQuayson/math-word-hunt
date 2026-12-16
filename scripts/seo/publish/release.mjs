// Production release of a staging-verified copy change. Same mechanics and order as the
// established pipeline (scripts/run-nextjs-hotfix-production.mjs): capture the serving
// deployment as rollback, build a non-aliased production candidate (--prod --skip-domain),
// probe it, promote, verify live, and roll back on any failure after promotion starts. The
// workflow fast-forwards main only after this succeeds, so a failed or rolled-back release
// never leaves its copy on main for a later release to ship.
// Requires VERCEL_TOKEN in the environment (never on the command line, never logged).
import { spawnSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export const SCOPE = "bright-path-ed-tech";
export const PROJECT = "mathnexa-platform-production";
export const ORIGIN = "https://mathnexa.com";
const LIVE_PATHS = ["/", "/about", "/online-math-prep", "/pricing", "/math-games"];

export function parseInspect(text) {
  const field = (name) => text.split("\n").map((l) => l.trim()).find((l) => new RegExp(`^${name}\\s`).test(l))?.split(/\s+/).slice(1).join(" ") ?? null;
  return { id: field("id"), name: field("name"), status: field("status"), url: field("url"), aliases: text.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("╶ https://")).map((l) => l.replace("╶ ", "")) };
}
// `vercel curl -i` output: status and Location of the final response, and everything after its headers.
export function parseResponse(text) {
  const statuses = [...text.matchAll(/^HTTP\/[0-9.]+ (\d{3})/gm)];
  return { status: Number(statuses.at(-1)?.[1] ?? 0), location: text.match(/^location:\s*(\S+)/im)?.[1] ?? null, body: text };
}
const redact = (s) => String(s).replace(/[A-Za-z0-9_-]{24,}/g, "[redacted]");

export const APP_PATHS = ["apps", "packages", "package.json", "package-lock.json", "vercel.json", "next.config.mjs", "next.config.js", "next.config.ts"];
export function gitChangedAppPaths(from) {
  const r = spawnSync("git", ["diff", "--name-only", `${from}..HEAD`, "--", ...APP_PATHS], { encoding: "utf8" });
  return r.status === 0 ? r.stdout.split(/\r?\n/).filter(Boolean) : null;
}
export async function release(plan, { vercel, fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), commit, log = () => {}, changedAppPaths = gitChangedAppPaths }) {
  const evidence = { startedAt: new Date().toISOString(), draftSha256: plan.draftSha256, requestId: plan.requestId, commit, steps: [] };
  const step = (name, data = {}) => { evidence.steps.push({ name, at: new Date().toISOString(), ...data }); log(name); };
  const inspect = (target) => parseInspect(vercel(["inspect", target, "--scope", SCOPE]));
  const probe = async (url) => { try { const r = await fetchImpl(url, { redirect: "manual", signal: AbortSignal.timeout(20000) }); return { status: r.status, text: r.status === 200 ? await r.text() : "" }; } catch { return { status: 0, text: "" }; } };
  const has = (html, text) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;|&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").includes(text);

  const before = inspect(ORIGIN);
  if (before.name !== PROJECT || !/Ready/.test(before.status ?? "")) return { ok: false, stage: "preflight", reason: "apex-not-serving-expected-project", evidence };
  // Ship nothing but the reviewed copy: every app/build change between the live build and
  // this commit must be one of the two target pages.
  const liveBuild = JSON.parse((await probe(`${ORIGIN}/api/health`)).text || "{}").build;
  const changed = changedAppPaths(liveBuild);
  evidence.liveBuild = liveBuild; evidence.appChanges = changed;
  if (!/^[a-f0-9]{40}$/.test(liveBuild ?? "") || !changed || changed.length === 0 || changed.some((p) => !["apps/platform-web/app/about/page.tsx", "apps/platform-web/app/online-math-prep/page.tsx"].includes(p))) return { ok: false, stage: "preflight", reason: "release-would-ship-unreviewed-app-changes", evidence };
  evidence.rollback = { id: before.id, url: before.url };
  step("preflight", { rollback: before.id });

  const out = vercel(["deploy", ".", "--project", PROJECT, "--scope", SCOPE, "--yes", "--prod", "--skip-domain", "--env", `MVH_SOURCE_REVISION=${commit}`, "--meta", `purpose=seo-copy-${plan.draftSha256.slice(0, 12)}`, "--meta", `candidateCommit=${commit}`]);
  const url = (out.match(/https:\/\/[a-z0-9-]+\.vercel\.app/g) ?? []).filter((u) => new RegExp(`^https://${PROJECT}-[a-z0-9]+-${SCOPE}\\.vercel\\.app$`).test(u)).pop();
  if (!url) return { ok: false, stage: "candidate", reason: "candidate-url-missing", evidence };
  let candidate = inspect(url);
  for (let i = 0; i < 96 && !/Ready/.test(candidate.status ?? ""); i++) { await sleep(5000); candidate = inspect(url); }
  if (!/Ready/.test(candidate.status ?? "") || candidate.aliases.includes(ORIGIN) || inspect(ORIGIN).id !== before.id) return { ok: false, stage: "candidate", reason: "candidate-not-ready-or-alias-moved", evidence };
  step("candidate", { id: candidate.id, url });

  // Production answers every page on a *.vercel.app host with a permanent redirect to the public
  // address, so the candidate cannot show its pages before promotion. A page must then either show
  // the copy or redirect to exactly its own public address; the copy itself was checked on the
  // staging preview of this same commit and is checked again live below, with rollback.
  const candidatePages = [];
  for (const e of plan.expected) {
    const page = parseResponse(vercel(["curl", e.path, "-s", "-i", "--deployment", candidate.id, "--scope", SCOPE, "--yes"]));
    const how = page.status === 200 && has(page.body, e.text) ? "copy-shown" : page.status === 308 && page.location === `${ORIGIN}${e.path}` ? "canonical-redirect" : null;
    if (!how) return { ok: false, stage: "candidate-probe", reason: `unexpected-page:${e.path}:${page.status}`, evidence };
    candidatePages.push({ path: e.path, how });
  }
  const health = vercel(["curl", "/api/health", "-s", "--deployment", candidate.id, "--scope", SCOPE, "--yes"]);
  if (!/"status"\s*:\s*"ready"/.test(health) || !/"environment"\s*:\s*"production-platform"/.test(health) || !health.includes(`"build":"${commit}"`)) return { ok: false, stage: "candidate-probe", reason: "health", evidence };
  step("candidate-probe", { pages: candidatePages });

  // From here on nothing may leave an unverified deployment serving: any error, a switch that does
  // not complete or a failed live check ends in a rollback that is itself confirmed.
  const servingBecomes = async (id) => {
    let last = null;
    for (let i = 0; i < 24; i++) { if (i) await sleep(5000); try { last = inspect(ORIGIN).id; } catch { last = null; } if (last === id) return true; }
    evidence.lastServing = last; return false;
  };
  const liveFailures = async () => {
    const failures = [];
    for (const path of LIVE_PATHS) { const r = await probe(`${ORIGIN}${path}`); if (r.status !== 200) failures.push(`${path}:${r.status}`); }
    for (const e of plan.expected) { const r = await probe(`${ORIGIN}${e.path}`); if (!has(r.text, e.text)) failures.push(`${e.path}:copy-missing`); }
    const live = await probe(`${ORIGIN}/api/health`); if (!live.text.includes(`"build":"${commit}"`)) failures.push("health:unexpected-build");
    const gate = await probe("https://showme.mathnexa.com/"); if (gate.status !== 401) failures.push(`showme-gate:${gate.status}`);
    return failures;
  };
  let failures;
  try {
    vercel(["promote", url, "--scope", SCOPE, "--yes"]);
    if (await servingBecomes(candidate.id)) {
      step("promote", { serving: candidate.id });
      // A second and third look, so one slow response does not undo a good release.
      for (let i = 0; i < 3; i++) { if (i) await sleep(10000); failures = await liveFailures(); if (!failures.length) break; }
    } else failures = ["promote:alias-did-not-move"];
  } catch (e) { failures = [`promote-or-verify-error:${redact(e.message)}`]; }
  if (failures.length) {
    let rolledBack = false;
    for (let i = 0; i < 3 && !rolledBack; i++) { if (i) await sleep(10000); try { vercel(["promote", before.id, "--scope", SCOPE, "--yes"]); } catch { /* confirmed by what is serving */ } rolledBack = await servingBecomes(before.id); }
    step("rollback", { rolledBack, failures });
    return { ok: false, stage: "live", reason: rolledBack ? "live-verification-failed-rolled-back" : "ROLLBACK-NOT-CONFIRMED-owner-must-promote-the-rollback-deployment", rolledBack, rollback: before.id, failures, evidence };
  }
  step("live", { verified: LIVE_PATHS.length + plan.expected.length + 2 });
  return { ok: true, deployment: candidate.id, rollback: before.id, evidence };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.VERCEL_TOKEN) { console.log(JSON.stringify({ ok: false, stage: "credentials", reason: "VERCEL_TOKEN-not-configured; held before production" })); process.exit(3); }
  const plan = JSON.parse(await readFile(process.argv[2], "utf8"));
  const commit = spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).stdout.trim();
  const vercel = (args) => { const r = spawnSync("npx", ["--yes", "vercel@68.0.0", ...args], { encoding: "utf8", shell: process.platform === "win32", env: process.env, timeout: 600000 }); if (r.status !== 0) throw new Error(`vercel-${args[0]}-failed ${redact(r.stderr).slice(-300)}`); return `${r.stdout}\n${r.stderr}`; };
  const result = await release(plan, { vercel, commit, log: (s) => console.log(`STEP ${s}`) }).catch((e) => ({ ok: false, stage: "error", reason: redact(e.message) }));
  await writeFile(process.argv[3] ?? "release-outcome.json", JSON.stringify(result, null, 2));
  console.log(JSON.stringify({ ok: result.ok, stage: result.stage, reason: result.reason, deployment: result.deployment, rollback: result.rollback ?? result.evidence?.rollback?.id }));
  if (!result.ok) process.exitCode = 1;
}
