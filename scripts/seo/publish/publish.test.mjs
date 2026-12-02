import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { applyPacket, validatePacket, checkText, sha256, TARGETS } from "./apply.mjs";
import { release, parseInspect } from "./release.mjs";
import { evaluate } from "./staging-check.mjs";

const files = async () => Object.fromEntries(await Promise.all(Object.values(TARGETS).map(async (p) => [p, (await readFile(new URL(`../../../${p}`, import.meta.url), "utf8")).replace(/\r\n/g, "\n")])));
const recs = [{ slot: "grade-scope", draft: "Online Math Prep lessons are organized by grade, from Grades 1–8, so families can start at the level a learner needs." }, { slot: "showme-relationship", draft: "Online Math Prep and the Worksheet Generator open in ShowMe Math, the MathNexa learning app, once your access is confirmed." }];
const gates = Object.fromEntries(["deterministic", "factualAccuracy", "gradeCoverage", "mathematics", "sources", "originality", "privacy", "usefulness"].map((g) => [g, { status: "pass", evidence: `evidence-${g}`, reviewer: "independent" }]));
async function packet(over = {}) {
  const f = await files();
  return { schemaVersion: 1, mode: "production", requestId: "a".repeat(64), proposalIds: ["proposal:manual:grade-range-scope", "proposal:manual:showme-relationship"], baseCommit: "b".repeat(40), baseFileHashes: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, sha256(v)])), recommendations: recs, draftSha256: sha256(recs), sourceHashes: { "https://mathnexa.com/about": "c".repeat(64) }, eligibility: gates, ...over };
}

test("an eligible packet becomes two plain JSX paragraphs at the fixed anchors only", async () => {
  const f = await files(); const r = applyPacket(await packet(), f);
  assert.equal(r.ok, true); assert.deepEqual(r.changed.sort(), Object.values(TARGETS).sort());
  assert.ok(r.files[TARGETS.about].includes(`<p>{${JSON.stringify(recs[0].draft)}}</p>`));
  assert.ok(r.files[TARGETS.prep].includes('<h2 id="prep-showme">How MathNexa and ShowMe Math connect</h2>'));
  for (const p of Object.values(TARGETS)) assert.equal(r.files[p].length - f[p].length > 0, true);
  assert.deepEqual(r.expected.map((e) => e.path), ["/about", "/online-math-prep"]);
});
test("generated text cannot inject markup, links, claims, other grades or deny the relationship", () => {
  for (const [slot, text] of [["grade-scope", "<script>alert(1)</script> padding padding"], ["grade-scope", "See https://example.com for Grades 1–8 lessons."], ["grade-scope", "Start a free trial today for Grades 1–8 learners."], ["grade-scope", "Lessons cover Grades 3–8 and also Grades 1–8."], ["grade-scope", "Lessons cover grades one through eight for learners."], ["showme-relationship", "MathNexa is independent of ShowMe Math in every way."], ["showme-relationship", "The app opens after access is confirmed for learners."], ["grade-scope", "Answers like 2 = 3 are checked for Grades 1–8 here."], ["grade-scope", "{process.env.SECRET} leaks for Grades 1–8 learners."]])
    assert.notDeepEqual(checkText(slot, text), [], text);
});
test("production requires real evidence for every gate and rejects self-review; hashes bind content", async () => {
  assert.deepEqual(validatePacket(await packet()), []);
  assert.ok(validatePacket(await packet({ eligibility: { ...gates, usefulness: { status: "pass", evidence: "" } } })).includes("gate:usefulness"));
  assert.ok(validatePacket(await packet({ eligibility: { ...gates, factualAccuracy: { status: "pass", evidence: "x", reviewer: "drafting-model" } } })).includes("self-review"));
  assert.ok(validatePacket(await packet({ draftSha256: "d".repeat(64) })).includes("draft-hash"));
  assert.ok(validatePacket(await packet({ proposalIds: ["proposal:new:one"] })).includes("proposal-ids"));
  const changedBase = await packet(); changedBase.baseFileHashes[TARGETS.about] = "e".repeat(64);
  assert.ok(applyPacket(changedBase, await files()).reasons.some((r) => r.startsWith("base-changed")));
  assert.deepEqual(validatePacket(await packet({ mode: "rehearsal", eligibility: undefined })), []);
});
test("staging evaluation fails on status, layout overflow, console errors or missing copy", () => {
  const ok = (viewport, path, extra = {}) => ({ viewport, path, status: 200, h1: true, overflowPx: 0, consoleErrors: 0, textVisible: path === "/about" ? ["T"] : [], ...extra });
  const base = ["mobile", "desktop"].flatMap((v) => ["/", "/about"].map((p) => ok(v, p)));
  assert.deepEqual(evaluate(base, [{ path: "/about", text: "T" }]), []);
  assert.ok(evaluate(base.map((r) => r.viewport === "mobile" && r.path === "/about" ? { ...r, overflowPx: 40 } : r), [{ path: "/about", text: "T" }]).length);
  assert.ok(evaluate(base.map((r) => ({ ...r, textVisible: [] })), [{ path: "/about", text: "T" }]).length);
  assert.ok(evaluate(base.map((r) => r.path === "/" ? { ...r, status: 500 } : r), []).length);
});
function fakeVercel({ serving = "dpl_live", candidateReady = true, copyOnCandidate = true, buildOk = true } = {}) {
  const calls = []; let alias = serving;
  const inspectOut = (id, name, status, aliases = []) => `  id\t\t${id}\n  name\t\tmathnexa-platform-production\n  status\t${status}\n  url\t\thttps://x\n${aliases.map((a) => `    ╶ ${a}`).join("\n")}`;
  const fn = (args) => { calls.push(args[0] === "curl" ? ["curl", args[1]] : args.slice(0, 2));
    if (args[0] === "inspect") return args[1] === "https://mathnexa.com" ? inspectOut(alias, "", "● Ready") : inspectOut("dpl_cand", "", candidateReady ? "● Ready" : "● Error");
    if (args[0] === "deploy") return "https://mathnexa-platform-production-abc123-bright-path-ed-tech.vercel.app";
    if (args[0] === "curl") return args[1] === "/api/health" ? (buildOk ? `{"status":"ready","environment":"production-platform","build":"${"f".repeat(40)}"}` : "{}") : (copyOnCandidate ? "<main><p>Fresh copy text here</p></main>" : "<main></main>");
    if (args[0] === "promote") { alias = args[1].startsWith("dpl_") ? args[1] : "dpl_cand"; return ""; }
    return ""; };
  return { fn, calls, alias: () => alias };
}
const plan = { draftSha256: "a".repeat(64), requestId: "b".repeat(64), expected: [{ path: "/about", text: "Fresh copy text here" }] };
const site = (live) => async (url) => { const u = new URL(url); if (u.hostname === "showme.mathnexa.com") return new Response("", { status: 401 }); if (u.pathname === "/api/health") return Response.json({ build: "c".repeat(40) }); return new Response(live && u.pathname === "/about" ? "<p>Fresh copy text here</p>" : "<p>page</p>", { status: 200 }); };
const commit = "f".repeat(40);
test("release: rollback captured, candidate probed, promoted, verified live", async () => {
  const v = fakeVercel(); const r = await release(plan, { vercel: v.fn, fetchImpl: site(true), commit, sleep: async () => {}, changedAppPaths: () => ["apps/platform-web/app/about/page.tsx"] });
  assert.equal(r.ok, true); assert.equal(r.rollback, "dpl_live"); assert.equal(v.alias(), "dpl_cand");
});
test("release refuses unreviewed app changes and stops before promotion on candidate failures", async () => {
  for (const changed of [["apps/platform-web/app/pricing/page.tsx"], [], null]) { const v = fakeVercel(); const r = await release(plan, { vercel: v.fn, fetchImpl: site(true), commit, changedAppPaths: () => changed }); assert.equal(r.stage, "preflight"); assert.equal(v.calls.some((c) => c[0] === "deploy"), false); }
  for (const opt of [{ copyOnCandidate: false }, { buildOk: false }, { candidateReady: false }]) { const v = fakeVercel(opt); const r = await release(plan, { vercel: v.fn, fetchImpl: site(true), commit, sleep: async () => {}, changedAppPaths: () => ["apps/platform-web/app/about/page.tsx"] }); assert.equal(r.ok, false); assert.equal(v.alias(), "dpl_live"); assert.equal(v.calls.some((c) => c[0] === "promote"), false); }
});
test("release rolls back automatically when live verification fails", async () => {
  const v = fakeVercel(); const r = await release(plan, { vercel: v.fn, fetchImpl: site(false), commit, sleep: async () => {}, changedAppPaths: () => ["apps/platform-web/app/about/page.tsx"] });
  assert.equal(r.ok, false); assert.equal(r.stage, "live"); assert.equal(r.rolledBack, true); assert.equal(v.alias(), "dpl_live");
});
test("inspect parser reads id, name, status and aliases", () => {
  assert.deepEqual(parseInspect("  id\t\tdpl_1\n  name\t\tp\n  status\t● Ready\n    ╶ https://mathnexa.com"), { id: "dpl_1", name: "p", status: "● Ready", url: null, aliases: ["https://mathnexa.com"] });
});
