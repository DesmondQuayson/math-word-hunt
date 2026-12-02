// Deterministic publication step. Generated text never chooses files, runs commands or
// approves itself: each accepted recommendation becomes one plain JSX string paragraph at
// a fixed anchor in one of two fixed pages, bound to exact base-file and draft hashes.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

export const TARGETS = { about: "apps/platform-web/app/about/page.tsx", prep: "apps/platform-web/app/online-math-prep/page.tsx" };
export const PAGES = { "grade-scope": "/about", "showme-relationship": "/online-math-prep" };
const ANCHORS = {
  "grade-scope": { file: TARGETS.about, anchor: '      </ul>\n    </section>\n    <section aria-labelledby="about-audience">' },
  "showme-relationship": { file: TARGETS.prep, anchor: '    <section aria-labelledby="prep-example">' }
};
export const sha256 = (value) => createHash("sha256").update(typeof value === "string" ? value : JSON.stringify(value)).digest("hex");
const HEX64 = /^[a-f0-9]{64}$/;

// Mirrors the private validator's hard rules; a second, independent line of defence.
export function checkText(slot, text) {
  const reasons = [];
  if (typeof text !== "string" || text.trim() !== text || text.length < 20 || text.length > 600) reasons.push("length-or-whitespace");
  if (/[<>`{}=×÷*$%\\]/u.test(text ?? "") || /https?:|www\.|@/i.test(text ?? "")) reasons.push("markup-url-symbol-or-contact");
  if (/free trial|price|percent|guarantee|rank(?:ing)?s? #?1|subscriber|students? improved|proven|best\b|official/i.test(text ?? "")) reasons.push("unsupported-claim");
  if (/\bgrades?\b/i.test(text ?? "") && !/Grades 1–8/.test(text ?? "")) reasons.push("grade-wording");
  if ([...(text ?? "").matchAll(/\bGrades?\s+(\d+)\s*(?:[–-]|to)\s*(\d+)/gi)].some((m) => m[1] !== "1" || m[2] !== "8")) reasons.push("other-grade-range");
  if (slot === "showme-relationship" && (!/\bShowMe Math\b/.test(text ?? "") || /Show-Me State|not affiliated|unaffiliated|independent of|separate from/i.test(text ?? ""))) reasons.push("showme-relationship");
  if (!(slot in ANCHORS)) reasons.push("slot");
  return reasons;
}

export function validatePacket(packet) {
  const reasons = [];
  const p = packet ?? {};
  if (p.schemaVersion !== 1) reasons.push("schema");
  if (!["rehearsal", "production"].includes(p.mode)) reasons.push("mode");
  if (!HEX64.test(p.requestId ?? "")) reasons.push("request-id");
  if (JSON.stringify(p.proposalIds) !== JSON.stringify(["proposal:manual:grade-range-scope", "proposal:manual:showme-relationship"])) reasons.push("proposal-ids");
  if (!/^[a-f0-9]{40}$/.test(p.baseCommit ?? "")) reasons.push("base-commit");
  if (!HEX64.test(p.baseFileHashes?.[TARGETS.about] ?? "") || !HEX64.test(p.baseFileHashes?.[TARGETS.prep] ?? "")) reasons.push("base-file-hashes");
  const recs = Array.isArray(p.recommendations) ? p.recommendations : [];
  if (recs.length < 1 || recs.length > 2 || new Set(recs.map((r) => r.slot)).size !== recs.length) reasons.push("recommendations");
  for (const r of recs) { if (Object.keys(r).sort().join() !== "draft,slot") reasons.push("recommendation-fields"); reasons.push(...checkText(r.slot, r.draft).map((x) => `${r.slot}:${x}`)); }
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

export function applyPacket(packet, files) {
  const reasons = validatePacket(packet);
  for (const path of Object.values(TARGETS)) if (sha256(files[path] ?? "") !== packet.baseFileHashes?.[path]) reasons.push(`base-changed:${path}`);
  if (reasons.length) return { ok: false, reasons };
  const next = { ...files };
  for (const r of packet.recommendations) {
    const { file, anchor } = ANCHORS[r.slot];
    if (next[file].split(anchor).length !== 2) return { ok: false, reasons: [`anchor:${r.slot}`] };
    const paragraph = `<p>{${JSON.stringify(r.draft)}}</p>`;
    next[file] = r.slot === "grade-scope"
      ? next[file].replace(anchor, anchor.replace("      </ul>\n", `      </ul>\n      ${paragraph}\n`))
      : next[file].replace(anchor, `    <section aria-labelledby="prep-showme">\n      <h2 id="prep-showme">How MathNexa and ShowMe Math connect</h2>\n      ${paragraph}\n    </section>\n${anchor}`);
  }
  const changed = Object.values(TARGETS).filter((path) => next[path] !== files[path]);
  return { ok: true, files: next, changed, branch: `seo/publish-${packet.mode}-${packet.draftSha256.slice(0, 12)}`, expected: packet.recommendations.map((r) => ({ path: PAGES[r.slot], text: r.draft })) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const packet = JSON.parse(await readFile(process.argv[2], "utf8"));
  const files = Object.fromEntries(await Promise.all(Object.values(TARGETS).map(async (p) => [p, (await readFile(p, "utf8")).replace(/\r\n/g, "\n")])));
  const result = applyPacket(packet, files);
  if (!result.ok) { console.log(JSON.stringify({ ok: false, reasons: result.reasons })); process.exit(2); }
  for (const p of result.changed) await writeFile(p, result.files[p]);
  await writeFile(process.argv[3] ?? "publish-plan.json", JSON.stringify({ branch: result.branch, changed: result.changed, expected: result.expected, draftSha256: packet.draftSha256, requestId: packet.requestId, proposalIds: packet.proposalIds, sourceHashes: packet.sourceHashes, mode: packet.mode }, null, 2));
  console.log(JSON.stringify({ ok: true, branch: result.branch, changed: result.changed }));
}
