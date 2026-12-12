// Deterministic publication step. Generated text never chooses files, headings, runs commands or
// approves itself: each accepted recommendation becomes one new section at a fixed anchor in one
// of two fixed pages, under the fixed heading of an owner-approved topic (docs/seo/ai-topics.json),
// bound to exact base-file and draft hashes. Each topic can be published once.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export const TARGETS = { about: "apps/platform-web/app/about/page.tsx", prep: "apps/platform-web/app/online-math-prep/page.tsx" };
export const PAGES = { "grade-scope": "/about", "showme-relationship": "/online-math-prep" };
export const TOPICS_FILE = "docs/seo/ai-topics.json";
export const TOPIC_POLICY = "owner-approved-topics-v1";
// New sections stack in publication order just before these anchors (2026-12-08: the original
// fixed paragraphs are closed topics; the relationship section is live by hand since v1.2.71).
const ANCHORS = {
  "grade-scope": { file: TARGETS.about, anchor: '    <section aria-labelledby="about-roadmap">' },
  "showme-relationship": { file: TARGETS.prep, anchor: '    <Notice label="Independent product" tone="information">\n      <strong>Formative practice, not an official assessment.</strong>' }
};
export const sha256 = (value) => createHash("sha256").update(typeof value === "string" ? value : JSON.stringify(value)).digest("hex");
const HEX64 = /^[a-f0-9]{64}$/;
const TOPIC_ID = /^[a-z0-9]+(?:-[a-z0-9]+){1,6}$/;
const HEADING = /^[A-Z][A-Za-z0-9 ,’'–-]{3,58}[A-Za-z0-9]$/;

// Mirrors the private validator's hard rules; a second, independent line of defence.
// Grade wording follows the live site: Online Math Prep is Grades 1–12 since v1.2.72 (2026-12-11);
// before that it was Grades 1–8, which is now refused as out of date.
export const OMP_GRADE_RANGE = "Grades 1–12";
export function checkText(slot, text) {
  const reasons = [];
  if (typeof text !== "string" || text.trim() !== text || text.length < 20 || text.length > 600) reasons.push("length-or-whitespace");
  if (/[<>`{}=×÷*$%\\]/u.test(text ?? "") || /https?:|www\.|@/i.test(text ?? "")) reasons.push("markup-url-symbol-or-contact");
  if (/free trial|price|percent|guarantee|rank(?:ing)?s? #?1|subscriber|students? improved|proven|best\b|official/i.test(text ?? "")) reasons.push("unsupported-claim");
  if (/\bgrades?\b/i.test(text ?? "") && !(text ?? "").includes(OMP_GRADE_RANGE)) reasons.push("grade-wording");
  if ([...(text ?? "").matchAll(/\bGrades?\s+(\d+)\s*(?:[–-]|to)\s*(\d+)/gi)].some((m) => m[1] !== "1" || m[2] !== "12")) reasons.push("other-grade-range");
  // Owner decision 2026-12-08: "ShowMe Math" is not a confirmed name and appears nowhere on the site.
  if (/\bShowMe Math\b|Show-Me State|state nickname|not affiliated|unaffiliated|independent of|separate from/i.test(text ?? "")) reasons.push("app-name-or-relationship");
  if (!(slot in ANCHORS)) reasons.push("slot");
  return reasons;
}

export function validateCatalog(catalog) {
  const c = catalog ?? {}; const reasons = [];
  if (c.schemaVersion !== 1 || c.policy !== TOPIC_POLICY || !Array.isArray(c.items) || c.items.length < 1 || c.items.length > 40) return ["catalog"];
  const ids = new Set();
  for (const t of c.items) {
    if (!t || Object.keys(t).some((k) => !["id", "slot", "heading", "status", "note"].includes(k)) || !TOPIC_ID.test(t.id ?? "") || t.id.length > 48 || ids.has(t.id) || !(t.slot in ANCHORS) || !["proposed", "approved", "closed"].includes(t.status) || (t.status !== "closed" && !HEADING.test(t.heading ?? ""))) reasons.push(`catalog-entry:${t?.id}`);
    ids.add(t?.id);
  }
  if (c.items.some((t) => t.status === "approved") && (!Number.isFinite(Date.parse(c.approvedAt)) || typeof c.approvedBy !== "string" || !c.approvedBy.trim())) reasons.push("catalog-approval");
  return reasons;
}

export function validatePacket(packet, catalog) {
  const reasons = [];
  const p = packet ?? {};
  if (p.schemaVersion !== 1) reasons.push("schema");
  if (!["rehearsal", "production"].includes(p.mode)) reasons.push("mode");
  if (!HEX64.test(p.requestId ?? "")) reasons.push("request-id");
  if (JSON.stringify(p.proposalIds) !== JSON.stringify(["proposal:manual:grade-range-scope", "proposal:manual:showme-relationship"])) reasons.push("proposal-ids");
  if (!/^[a-f0-9]{40}$/.test(p.baseCommit ?? "")) reasons.push("base-commit");
  if (!HEX64.test(p.baseFileHashes?.[TARGETS.about] ?? "") || !HEX64.test(p.baseFileHashes?.[TARGETS.prep] ?? "")) reasons.push("base-file-hashes");
  const catalogReasons = validateCatalog(catalog); reasons.push(...catalogReasons);
  const recs = Array.isArray(p.recommendations) ? p.recommendations : [];
  if (recs.length < 1 || recs.length > 2 || new Set(recs.map((r) => r.slot)).size !== recs.length) reasons.push("recommendations");
  for (const r of recs) {
    if (Object.keys(r).sort().join() !== "draft,slot,topic") reasons.push("recommendation-fields");
    const topic = catalogReasons.length ? null : catalog.items.find((t) => t.id === r.topic);
    if (!topic || topic.status !== "approved" || topic.slot !== r.slot) reasons.push(`${r.slot}:topic-not-approved`);
    reasons.push(...checkText(r.slot, r.draft).map((x) => `${r.slot}:${x}`));
  }
  if (p.draftSha256 !== sha256(recs)) reasons.push("draft-hash");
  if (!p.sourceHashes || Object.values(p.sourceHashes).some((h) => !HEX64.test(h))) reasons.push("source-hashes");
  // Production needs real evidence for every gate; a model approving its own draft never counts.
  if (p.mode === "production") {
    const e = p.eligibility ?? {};
    for (const gate of ["deterministic", "factualAccuracy", "gradeCoverage", "mathematics", "sources", "originality", "privacy", "usefulness"]) if (e[gate]?.status !== "pass" || typeof e[gate]?.evidence !== "string" || !e[gate].evidence) reasons.push(`gate:${gate}`);
    if (["drafting-model", "self"].includes(e.factualAccuracy?.reviewer) || ["drafting-model", "self"].includes(e.usefulness?.reviewer)) reasons.push("self-review");
  }
  return reasons;
}

export function section(topic, draft) {
  return `    <section aria-labelledby="ai-${topic.id}">\n      <h2 id="ai-${topic.id}">{${JSON.stringify(topic.heading)}}</h2>\n      <p>{${JSON.stringify(draft)}}</p>\n    </section>\n`;
}

export function applyPacket(packet, files, catalog) {
  const reasons = validatePacket(packet, catalog);
  for (const path of Object.values(TARGETS)) if (sha256(files[path] ?? "") !== packet.baseFileHashes?.[path]) reasons.push(`base-changed:${path}`);
  if (reasons.length) return { ok: false, reasons };
  const next = { ...files };
  for (const r of packet.recommendations) {
    const { file, anchor } = ANCHORS[r.slot];
    const topic = catalog.items.find((t) => t.id === r.topic);
    if (next[file].split(anchor).length !== 2) return { ok: false, reasons: [`anchor:${r.slot}`] };
    if (next[file].includes(`id="ai-${topic.id}"`)) return { ok: false, reasons: [`${r.slot}:topic-already-published`] };
    next[file] = next[file].replace(anchor, `${section(topic, r.draft)}${anchor}`);
  }
  const changed = Object.values(TARGETS).filter((path) => next[path] !== files[path]);
  return { ok: true, files: next, changed, branch: `seo/publish-${packet.mode}-${packet.draftSha256.slice(0, 12)}`, expected: packet.recommendations.map((r) => ({ path: PAGES[r.slot], text: r.draft })) };
}

// Approved topics whose fixed section is not on its page yet. The weekly AI lease waits for one,
// so an exhausted (or unapproved, or malformed) catalog leaves the shared proposals to SEO findings.
export function unpublishedTopics(catalog, files) {
  if (validateCatalog(catalog).length) return [];
  return catalog.items.filter((t) => t.status === "approved" && !(files[ANCHORS[t.slot].file] ?? "").includes(`id="ai-${t.id}"`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const packet = JSON.parse(await readFile(process.argv[2], "utf8"));
  const catalog = JSON.parse(await readFile(TOPICS_FILE, "utf8"));
  const files = Object.fromEntries(await Promise.all(Object.values(TARGETS).map(async (p) => [p, (await readFile(p, "utf8")).replace(/\r\n/g, "\n")])));
  const result = applyPacket(packet, files, catalog);
  if (!result.ok) { console.log(JSON.stringify({ ok: false, reasons: result.reasons })); process.exit(2); }
  for (const p of result.changed) await writeFile(p, result.files[p]);
  await writeFile(process.argv[3] ?? "publish-plan.json", JSON.stringify({ branch: result.branch, changed: result.changed, expected: result.expected, draftSha256: packet.draftSha256, requestId: packet.requestId, proposalIds: packet.proposalIds, sourceHashes: packet.sourceHashes, mode: packet.mode }, null, 2));
  console.log(JSON.stringify({ ok: true, branch: result.branch, changed: result.changed }));
}
