import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { applyPacket, validatePacket, validateCatalog, checkText, sha256, TARGETS, TOPICS_FILE } from "./apply.mjs";
import { release, parseInspect, parseResponse } from "./release.mjs";
import { evaluate } from "./staging-check.mjs";

const files = async () => Object.fromEntries(await Promise.all(Object.values(TARGETS).map(async (p) => [p, (await readFile(new URL(`../../../${p}`, import.meta.url), "utf8")).replace(/\r\n/g, "\n")])));
// Synthetic catalog (fixed statuses for these tests); the checked-in docs/seo/ai-topics.json is checked separately.
const catalog = { schemaVersion: 1, policy: "owner-approved-topics-v1", approvedAt: "2026-12-09T00:00:00Z", approvedBy: "owner in chat (fixture)", items: [
  { id: "grade-scope-2026-12-07", slot: "grade-scope", status: "closed" },
  { id: "about-how-lessons-work", slot: "grade-scope", heading: "How Online Math Prep teaches each idea", status: "approved" },
  { id: "prep-who-it-is-for", slot: "showme-relationship", heading: "Who Online Math Prep is for", status: "approved" },
  { id: "prep-printables", slot: "showme-relationship", heading: "Printable homework and quizzes", status: "proposed" }] };
const recs = [{ slot: "grade-scope", topic: "about-how-lessons-work", draft: "Each Online Math Prep idea moves from a narrated lesson to guided practice with hints, then independent practice and a quick check." }, { slot: "showme-relationship", topic: "prep-who-it-is-for", draft: "Teachers can use Online Math Prep for classroom instruction, and families can use it for extra practice at home." }];
const gates = Object.fromEntries(["deterministic", "factualAccuracy", "gradeCoverage", "mathematics", "sources", "originality", "privacy", "usefulness"].map((g) => [g, { status: "pass", evidence: `evidence-${g}`, reviewer: "independent" }]));
async function packet(over = {}) {
  const f = await files();
  const recommendations = over.recommendations ?? recs;
  return { schemaVersion: 1, mode: "production", requestId: "a".repeat(64), proposalIds: ["proposal:manual:grade-range-scope", "proposal:manual:showme-relationship"], baseCommit: "b".repeat(40), baseFileHashes: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, sha256(v)])), recommendations, draftSha256: sha256(recommendations), sourceHashes: { "https://mathnexa.com/about": "c".repeat(64) }, eligibility: gates, ...over };
}

test("an eligible packet becomes one new section per approved topic, under its fixed heading, at fixed anchors only", async () => {
  const f = await files(); const r = applyPacket(await packet(), f, catalog);
  assert.equal(r.ok, true); assert.deepEqual(r.changed.sort(), Object.values(TARGETS).sort());
  assert.ok(r.files[TARGETS.about].includes(`<h2 id="ai-about-how-lessons-work">{"How Online Math Prep teaches each idea"}</h2>\n      <p>{${JSON.stringify(recs[0].draft)}}</p>\n    </section>\n    <section aria-labelledby="about-roadmap">`));
  assert.ok(r.files[TARGETS.prep].includes('<section aria-labelledby="ai-prep-who-it-is-for">'));
  assert.ok(r.files[TARGETS.prep].indexOf('aria-labelledby="prep-app"') < r.files[TARGETS.prep].indexOf('aria-labelledby="ai-prep-who-it-is-for"'), "after the live v1.2.71 section");
  assert.equal(r.files[TARGETS.prep].includes("ShowMe Math"), false);
  for (const p of Object.values(TARGETS)) assert.equal(r.files[p].length - f[p].length > 0, true);
  assert.deepEqual(r.expected.map((e) => e.path), ["/about", "/online-math-prep"]);
  // A topic is published once: the same topic again is refused.
  const again = await packet(); again.baseFileHashes = Object.fromEntries(Object.entries(r.files).map(([k, v]) => [k, sha256(v)]));
  assert.deepEqual(applyPacket(again, r.files, catalog).reasons, ["grade-scope:topic-already-published"]);
});
test("generated text cannot inject markup, links, claims, other grades, the unconfirmed app name or deny the relationship", () => {
  for (const [slot, text] of [["grade-scope", "<script>alert(1)</script> padding padding"], ["grade-scope", "See https://example.com for Grades 1–12 lessons."], ["grade-scope", "Start a free trial today for Grades 1–12 learners."], ["grade-scope", "Lessons cover Grades 3–8 and also Grades 1–12."], ["grade-scope", "Lessons cover grades one through twelve for learners."], ["grade-scope", "Online Math Prep currently covers Grades 1–8 for learners."], ["grade-scope", "Online Math Prep covers Grades 1–12 and Grades 9–12 courses."], ["showme-relationship", "MathNexa is independent of the learning app in every way."], ["grade-scope", "Lessons open in ShowMe Math once access is confirmed."], ["showme-relationship", "The app is not the Show-Me State nickname, just an app."], ["grade-scope", "Answers like 2 = 3 are checked for Grades 1–8 here."], ["grade-scope", "{process.env.SECRET} leaks for Grades 1–8 learners."]])
    assert.notDeepEqual(checkText(slot, text), [], text);
  assert.deepEqual(checkText("showme-relationship", "The app opens after access is confirmed for learners."), []);
  // The live range since v1.2.72 passes; the old range is refused as out of date.
  assert.deepEqual(checkText("grade-scope", "Online Math Prep covers Grades 1–12 with lessons, guided practice and quick checks."), []);
  assert.ok(checkText("grade-scope", "Online Math Prep covers Grades 1–8 with lessons, guided practice and quick checks.").includes("other-grade-range"));
});
test("only approved topics in a recorded owner approval are publishable, in the fixture and in the checked-in catalog", async () => {
  assert.ok(validatePacket(await packet({ recommendations: [{ ...recs[1], topic: "prep-printables" }] }), catalog).includes("showme-relationship:topic-not-approved"));
  assert.ok(validatePacket(await packet({ recommendations: [{ ...recs[0], topic: "prep-who-it-is-for" }] }), catalog).includes("grade-scope:topic-not-approved"));
  assert.ok(validatePacket(await packet({ recommendations: [{ ...recs[0], topic: "grade-scope-2026-12-07" }] }), catalog).includes("grade-scope:topic-not-approved"));
  assert.ok(validatePacket(await packet({ recommendations: [{ slot: recs[0].slot, draft: recs[0].draft }] }), catalog).includes("recommendation-fields"));
  assert.ok(validatePacket(await packet(), { ...catalog, approvedAt: null }).includes("catalog-approval"));
  const checkedIn = JSON.parse(await readFile(new URL(`../../../${TOPICS_FILE}`, import.meta.url), "utf8"));
  assert.deepEqual(validateCatalog(checkedIn), []);
  // Holds whatever the owner has approved so far: every topic that is not approved is refused.
  for (const t of checkedIn.items.filter((item) => item.status !== "approved"))
    assert.ok(validatePacket(await packet({ recommendations: [{ ...recs.find((r) => r.slot === t.slot), topic: t.id }] }), checkedIn).includes(`${t.slot}:topic-not-approved`), t.id);
  for (const t of checkedIn.items.filter((item) => item.status === "approved"))
    assert.ok(!validatePacket(await packet({ recommendations: [{ ...recs.find((r) => r.slot === t.slot), topic: t.id }] }), checkedIn).some((r) => r.includes("topic-not-approved")), t.id);
});
test("production requires real evidence for every gate and rejects self-review; hashes bind content", async () => {
  assert.deepEqual(validatePacket(await packet(), catalog), []);
  assert.ok(validatePacket(await packet({ eligibility: { ...gates, usefulness: { status: "pass", evidence: "" } } }), catalog).includes("gate:usefulness"));
  assert.ok(validatePacket(await packet({ eligibility: { ...gates, factualAccuracy: { status: "pass", evidence: "x", reviewer: "drafting-model" } } }), catalog).includes("self-review"));
  assert.ok(validatePacket(await packet({ draftSha256: "d".repeat(64) }), catalog).includes("draft-hash"));
  assert.ok(validatePacket(await packet({ proposalIds: ["proposal:new:one"] }), catalog).includes("proposal-ids"));
  const changedBase = await packet(); changedBase.baseFileHashes[TARGETS.about] = "e".repeat(64);
  assert.ok(applyPacket(changedBase, await files(), catalog).reasons.some((r) => r.startsWith("base-changed")));
  assert.deepEqual(validatePacket(await packet({ mode: "rehearsal", eligibility: undefined }), catalog), []);
});
test("staging evaluation fails on status, layout overflow, console errors or missing copy", () => {
  const ok = (viewport, path, extra = {}) => ({ viewport, path, status: 200, h1: true, overflowPx: 0, consoleErrors: 0, textVisible: path === "/about" ? ["T"] : [], ...extra });
  const base = ["mobile", "desktop"].flatMap((v) => ["/", "/about"].map((p) => ok(v, p)));
  assert.deepEqual(evaluate(base, [{ path: "/about", text: "T" }]), []);
  assert.ok(evaluate(base.map((r) => r.viewport === "mobile" && r.path === "/about" ? { ...r, overflowPx: 40 } : r), [{ path: "/about", text: "T" }]).length);
  assert.ok(evaluate(base.map((r) => ({ ...r, textVisible: [] })), [{ path: "/about", text: "T" }]).length);
  assert.ok(evaluate(base.map((r) => r.path === "/" ? { ...r, status: 500 } : r), []).length);
});
// By default the candidate answers pages the way production really does: a permanent redirect to the public address.
function fakeVercel({ serving = "dpl_live", candidateReady = true, page = (path) => `HTTP/1.1 308 Permanent Redirect\r\nLocation: https://mathnexa.com${path}\r\n\r\nRedirecting...`, buildOk = true, promote = (target) => target } = {}) {
  const calls = []; let alias = serving;
  const inspectOut = (id, name, status, aliases = []) => `  id\t\t${id}\n  name\t\tmathnexa-platform-production\n  status\t${status}\n  url\t\thttps://x\n${aliases.map((a) => `    ╶ ${a}`).join("\n")}`;
  const fn = (args) => { calls.push(args[0] === "curl" ? ["curl", args[1]] : args.slice(0, 2));
    if (args[0] === "inspect") return args[1] === "https://mathnexa.com" ? inspectOut(alias, "", "● Ready") : inspectOut("dpl_cand", "", candidateReady ? "● Ready" : "● Error");
    if (args[0] === "deploy") return "https://mathnexa-platform-production-abc123-bright-path-ed-tech.vercel.app";
    if (args[0] === "curl") return args[1] === "/api/health" ? (buildOk ? `{"status":"ready","environment":"production-platform","build":"${"f".repeat(40)}"}` : "{}") : page(args[1]);
    if (args[0] === "promote") { const next = promote(args[1].startsWith("dpl_") ? args[1] : "dpl_cand", alias); if (next) alias = next; return ""; }
    return ""; };
  return { fn, calls, alias: () => alias };
}
const plan = { draftSha256: "a".repeat(64), requestId: "b".repeat(64), expected: [{ path: "/about", text: "Fresh copy text here" }] };
// The public site as visitors see it: health and copy follow whichever deployment is serving.
const site = (live, v = null) => async (url) => { const u = new URL(url); const onCandidate = !v || v.alias() === "dpl_cand"; if (u.hostname === "showme.mathnexa.com") return new Response("", { status: 401 }); if (u.pathname === "/api/health") return new Response(`{"status":"ready","build":"${v && onCandidate ? commit : "c".repeat(40)}"}`); return new Response(live && onCandidate && u.pathname === "/about" ? "<p>Fresh copy text here</p>" : "<p>page</p>", { status: 200 }); };
const commit = "f".repeat(40);
test("release: rollback captured, candidate probed, promoted, verified live", async () => {
  const v = fakeVercel(); const r = await release(plan, { vercel: v.fn, fetchImpl: site(true, v), commit, sleep: async () => {}, changedAppPaths: () => ["apps/platform-web/app/about/page.tsx"] });
  assert.equal(r.ok, true); assert.equal(r.rollback, "dpl_live"); assert.equal(v.alias(), "dpl_cand");
});
test("release refuses unreviewed app changes and stops before promotion on candidate failures", async () => {
  for (const changed of [["apps/platform-web/app/pricing/page.tsx"], [], null]) { const v = fakeVercel(); const r = await release(plan, { vercel: v.fn, fetchImpl: site(true), commit, changedAppPaths: () => changed }); assert.equal(r.stage, "preflight"); assert.equal(v.calls.some((c) => c[0] === "deploy"), false); }
  for (const opt of [{ page: () => "HTTP/1.1 200 OK\r\n\r\n<main></main>" }, { page: () => "HTTP/1.1 308 Permanent Redirect\r\nLocation: https://mathnexa.com/\r\n\r\n" }, { page: () => "HTTP/1.1 500 Internal Server Error\r\n\r\n" }, { page: () => "" }, { buildOk: false }, { candidateReady: false }]) { const v = fakeVercel(opt); const r = await release(plan, { vercel: v.fn, fetchImpl: site(true), commit, sleep: async () => {}, changedAppPaths: () => ["apps/platform-web/app/about/page.tsx"] }); assert.equal(r.ok, false); assert.equal(v.alias(), "dpl_live"); assert.equal(v.calls.some((c) => c[0] === "promote"), false); }
});
test("release rolls back automatically when live verification fails", async () => {
  const v = fakeVercel(); const r = await release(plan, { vercel: v.fn, fetchImpl: site(false, v), commit, sleep: async () => {}, changedAppPaths: () => ["apps/platform-web/app/about/page.tsx"] });
  assert.equal(r.ok, false); assert.equal(r.stage, "live"); assert.equal(r.rolledBack, true); assert.equal(v.alias(), "dpl_live");
});
const PAGES_CHANGED = { changedAppPaths: () => ["apps/platform-web/app/about/page.tsx"], sleep: async () => {}, commit };
test("the candidate may show the copy or redirect to exactly its own public address", async () => {
  const shown = fakeVercel({ page: () => "HTTP/1.1 200 OK\r\n\r\n<main><p>Fresh copy text here</p></main>" });
  const a = await release(plan, { vercel: shown.fn, fetchImpl: site(true, shown), ...PAGES_CHANGED });
  assert.equal(a.ok, true); assert.deepEqual(a.evidence.steps.find((x) => x.name === "candidate-probe").pages, [{ path: "/about", how: "copy-shown" }]);
  const redirected = fakeVercel(); const b = await release(plan, { vercel: redirected.fn, fetchImpl: site(true, redirected), ...PAGES_CHANGED });
  assert.equal(b.ok, true); assert.equal(b.evidence.steps.find((x) => x.name === "candidate-probe").pages[0].how, "canonical-redirect");
  assert.deepEqual(parseResponse("HTTP/1.1 308 Permanent Redirect\r\nLocation: https://mathnexa.com/about\r\n\r\nRedirecting...").location, "https://mathnexa.com/about");
});
test("nothing unverified keeps serving: errors, a switch that never completes and a wrong live build all roll back", async () => {
  // The promote command fails although the alias moved.
  const threw = fakeVercel({ promote: (target) => target }); const boom = (args) => { const out = threw.fn(args); if (args[0] === "promote" && !args[1].startsWith("dpl_")) throw new Error("promote timed out"); return out; };
  const a = await release(plan, { vercel: boom, fetchImpl: site(true, threw), ...PAGES_CHANGED });
  assert.equal(a.ok, false); assert.equal(a.rolledBack, true); assert.equal(threw.alias(), "dpl_live");
  // The alias never moves.
  const stuck = fakeVercel({ promote: (target, now) => (target === "dpl_live" ? target : now) }); const b = await release(plan, { vercel: stuck.fn, fetchImpl: site(true, stuck), ...PAGES_CHANGED });
  assert.equal(b.ok, false); assert.deepEqual(b.failures, ["promote:alias-did-not-move"]); assert.equal(b.rolledBack, true); assert.equal(stuck.calls.filter((c) => c[0] === "promote").at(-1)[1], "dpl_live");
  // The public site reports another build.
  const wrong = fakeVercel(); const c = await release(plan, { vercel: wrong.fn, fetchImpl: async (url) => (new URL(url).pathname === "/api/health" ? new Response(`{"build":"${"c".repeat(40)}"}`) : site(true, wrong)(url)), ...PAGES_CHANGED });
  assert.equal(c.ok, false); assert.deepEqual(c.failures, ["health:unexpected-build"]); assert.equal(wrong.alias(), "dpl_live");
});
test("one slow live response is retried; a rollback that cannot be confirmed is reported as such", async () => {
  const v = fakeVercel(); let first = true;
  const flaky = async (url) => { if (new URL(url).pathname === "/pricing" && first) { first = false; return new Response("", { status: 503 }); } return site(true, v)(url); };
  const ok = await release(plan, { vercel: v.fn, fetchImpl: flaky, ...PAGES_CHANGED }); assert.equal(ok.ok, true); assert.equal(v.alias(), "dpl_cand");
  const lost = fakeVercel({ promote: (target, now) => (target === "dpl_live" ? now : target) }); const r = await release(plan, { vercel: lost.fn, fetchImpl: site(false, lost), ...PAGES_CHANGED });
  assert.equal(r.ok, false); assert.equal(r.rolledBack, false); assert.match(r.reason, /ROLLBACK-NOT-CONFIRMED/); assert.equal(r.rollback, "dpl_live");
});
test("inspect parser reads id, name, status and aliases", () => {
  assert.deepEqual(parseInspect("  id\t\tdpl_1\n  name\t\tp\n  status\t● Ready\n    ╶ https://mathnexa.com"), { id: "dpl_1", name: "p", status: "● Ready", url: null, aliases: ["https://mathnexa.com"] });
});
test("production stays off unless the owner switch is exactly 'true', checked before any checkout, credential or push", async () => {
  const wf = (await readFile(new URL("../../../.github/workflows/mathnexa-publish.yml", import.meta.url), "utf8")).replace(/\r\n/g, "\n");
  const start = wf.indexOf("\n  production:\n");
  assert.ok(start > 0, "production job present");
  const job = wf.slice(start);
  const steps = job.slice(job.indexOf("    steps:\n"));
  const firstStep = steps.slice(0, steps.indexOf("\n      - ", steps.indexOf("\n      - ") + 1));
  assert.match(firstStep, /- name: Production publication switched on/);
  assert.match(firstStep, /PRODUCTION_PUBLISH_ENABLED: \$\{\{ vars\.MATHNEXA_PRODUCTION_PUBLISH_ENABLED \}\}/);
  assert.match(firstStep, /if \[ "\$PRODUCTION_PUBLISH_ENABLED" != "true" \]; then/);
  assert.match(firstStep, /exit 1/);
  const at = (s) => job.indexOf(s);
  const push = 'git push origin "$HEAD_SHA:refs/heads/main"';
  for (const later of ["actions/checkout@", "secrets.VERCEL_TOKEN", push, "release.mjs"]) {
    assert.ok(at(later) > 0, `${later} is present`);
    assert.ok(at(later) > at("Production publication switched on"), `${later} comes after the switch`);
  }
  // Main changes only after the release is verified live; the checks before it change nothing.
  assert.ok(at("main moved; not releasing") < at("release.mjs") && at("required Vercel status is not success") < at("release.mjs"));
  assert.ok(at(push) > at("node scripts/seo/publish/release.mjs"));
  assert.equal((job.match(/git push/g) ?? []).length, 2); assert.equal(/--force|-f |\+refs|bypass/.test(job.replace(/Never force, never bypass\./, "")), false);
  // Rehearsal (implement, staging, cleanup) does not read the switch.
  assert.equal((wf.slice(0, start).match(/vars\.MATHNEXA_PRODUCTION_PUBLISH_ENABLED/g) ?? []).length, 0);
});
