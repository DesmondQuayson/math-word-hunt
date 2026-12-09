// Production release of a merged, staging-verified copy change. Same mechanics as the
// established pipeline (scripts/run-nextjs-hotfix-production.mjs): capture the serving
// deployment as rollback, build a non-aliased production candidate (--prod --skip-domain),
// probe it, promote, verify live, and roll back on any live failure.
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

  for (const e of plan.expected) {
    const body = vercel(["curl", e.path, "-s", "--deployment", candidate.id, "--scope", SCOPE, "--yes"]);
    if (!has(body, e.text)) return { ok: false, stage: "candidate-probe", reason: `copy-missing:${e.path}`, evidence };
  }
  const health = vercel(["curl", "/api/health", "-s", "--deployment", candidate.id, "--scope", SCOPE, "--yes"]);
  if (!/"status"\s*:\s*"ready"/.test(health) || !/"environment"\s*:\s*"production-platform"/.test(health) || !health.includes(`"build":"${commit}"`)) return { ok: false, stage: "candidate-probe", reason: "health", evidence };
  step("candidate-probe");

  vercel(["promote", url, "--scope", SCOPE, "--yes"]);
  const after = inspect(ORIGIN);
  if (after.id !== candidate.id) return { ok: false, stage: "promote", reason: "alias-did-not-move", evidence };
  step("promote", { serving: after.id });

  const failures = [];
  for (const path of LIVE_PATHS) { const r = await probe(`${ORIGIN}${path}`); if (r.status !== 200) failures.push(`${path}:${r.status}`); }
  for (const e of plan.expected) { const r = await probe(`${ORIGIN}${e.path}`); if (!has(r.text, e.text)) failures.push(`${e.path}:copy-missing`); }
  const gate = await probe("https://showme.mathnexa.com/"); if (gate.status !== 401) failures.push(`showme-gate:${gate.status}`);
  if (failures.length) {
    vercel(["promote", before.id, "--scope", SCOPE, "--yes"]);
    const back = inspect(ORIGIN);
    step("rollback", { serving: back.id, failures });
    return { ok: false, stage: "live", reason: "live-verification-failed-rolled-back", rolledBack: back.id === before.id, failures, evidence };
  }
  step("live", { verified: LIVE_PATHS.length + plan.expected.length + 1 });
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
