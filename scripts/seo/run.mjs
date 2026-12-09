import { mkdir, readFile, writeFile, open, unlink, appendFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { parseArgs } from 'node:util';
import { auditPublicSites } from './public-audit.mjs';
import { buildReport, renderReport } from './report.mjs';
import { reserveAiPlan, AI_REQUEST_ID } from './proposal-reservations.mjs';
import { aiReservationAllowed, pendingManualProposals } from './ai-cycle.mjs';
import { aiProbeRequested } from './ai-probe.mjs';
import { TARGETS, TOPICS_FILE, unpublishedTopics } from './publish/apply.mjs';

// Owner-approved topics not yet published in the checked-out source; any read problem counts as none (no lease).
async function weeklyTopicsLeft() {
  try {
    const catalog = JSON.parse(await readFile(resolve(TOPICS_FILE), 'utf8'));
    const files = Object.fromEntries(await Promise.all(Object.values(TARGETS).map(async (p) => [p, (await readFile(resolve(p), 'utf8')).replace(/\r\n/g, '\n')])));
    return unpublishedTopics(catalog, files).length;
  } catch { return 0; }
}

const { values } = parseArgs({ options: {
  config: { type: 'string', default: 'docs/seo/config.json' },
  output: { type: 'string', default: '.seo-output' },
  previous: { type: 'string' }, snapshot: { type: 'string' }, offline: { type: 'boolean', default: false }
} });
const output = resolve(values.output);
await mkdir(output, { recursive: true });
const lockPath = join(output, '.lock');
let lock;
try {
  lock = await open(lockPath, 'wx');
  await lock.writeFile(JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
  const config = JSON.parse(await readFile(resolve(values.config), 'utf8'));
  const previous = values.previous ? JSON.parse(await readFile(resolve(values.previous), 'utf8')) : null;
  let proposalReservations = null;
  try { proposalReservations = JSON.parse(await readFile(join(output, 'proposal-reservations.json'), 'utf8')); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (values.offline && !values.snapshot) throw new Error('--offline requires --snapshot with a saved public audit JSON');
  const audit = values.offline ? JSON.parse(await readFile(resolve(values.snapshot), 'utf8')) : await auditPublicSites(config);
  const probe = aiProbeRequested(process.env);
  if(probe && values.offline)throw Error('Probe requires live public audit');
  if (!values.offline && audit.complete) {
    const aiGate = { manualPending: pendingManualProposals(config, previous), topicsLeft: config.aiDraftReservationCycle === 'weekly' ? await weeklyTopicsLeft() : 0 };
    if (aiReservationAllowed(config, audit.observedAt, aiGate) || probe) proposalReservations = reserveAiPlan(previous, proposalReservations, new Date(audit.observedAt));
  }
  const runId = process.env.GITHUB_RUN_ID;
  const runUrl = /^\d+$/.test(runId ?? '') ? `https://github.com/DesmondQuayson/math-word-hunt/actions/runs/${runId}` : null;
  const commit = process.env.GITHUB_SHA;
  const report = buildReport(audit, { previous, proposalReservations, manualProposals: config.manualProposals ?? [], mode: values.offline ? 'offline-replay' : 'live', sourceCommit: /^[a-f\d]{40}$/.test(commit ?? '') ? commit : null, runUrl });
  if(probe)report.aiProbe={requestId:AI_REQUEST_ID,runId};
  const markdown = renderReport(report);
  // .lock prevents concurrent writers; publication occurs only after all files exist.
  await writeFile(join(output, 'audit.json'), `${JSON.stringify(audit, null, 2)}\n`);
  await writeFile(join(output, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  await writeFile(join(output, 'report.md'), markdown);
  if(proposalReservations)await writeFile(join(output,'proposal-reservations.json'),JSON.stringify(proposalReservations,null,2)+'\n');
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, markdown);
  console.log(`SEO ${report.status}; ${audit.requestsUsed} bounded requests; ${audit.findings.length} findings. Saved ${output}`);
  if (!audit.complete) process.exitCode = 1;
} catch (error) {
  // Do not echo response bodies, tokens, remote error details, or supplied path contents.
  console.error(error.code === 'EEXIST' ? 'SEO output is locked by another run. Inspect its .lock before retrying.' : 'SEO run failed. Check configuration, input files, and the saved public report if present.');
  process.exitCode = 1;
} finally {
  if (lock) { await lock.close(); await unlink(lockPath); }
}
