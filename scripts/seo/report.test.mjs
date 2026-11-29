import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReport, renderReport, reportingWeek } from './report.mjs';
import { reserveSlots } from './proposal-reservations.mjs';

const audit = (date = '2026-11-23T13:00:00.000Z', count = 4) => ({
  schemaVersion: 1, observedAt: date, requestsUsed: 3, requestLimit: 30, complete: true,
  sites: [{ origin: 'https://mathnexa.com', robots: { url: 'https://mathnexa.com/robots.txt', status: 200 }, sitemap: { url: 'https://mathnexa.com/sitemap.xml', status: 200 }, pages: [{ url: 'https://mathnexa.com/', status: 200, title: 'Public', canonical: 'https://mathnexa.com/', h1Count: 1 }] }],
  findings: Array.from({ length: count }, (_, i) => ({ id: `test-${i}`, target: 'https://mathnexa.com/', severity: 'warning', message: `Observed issue ${i}` }))
});

test('public automatic and manual writers respect private AI capacity holds across reruns', () => {
  const first=buildReport(audit(),{now:new Date('2026-11-23T14:00:00Z')});
  const ledger=reserveSlots(first,null,{requestId:'a'.repeat(64),cycle:'2026-11-30',slots:2,now:'2026-11-30T13:00:00Z'}).ledger;
  const options={previous:first,proposalReservations:ledger,now:new Date('2026-11-30T14:00:00Z')};
  const second=buildReport(audit('2026-11-30T13:00:00Z',8),options);
  assert.equal(second.newProposalIds.length,0);assert.equal(second.proposalBudget.used,2);
  assert.equal(buildReport(audit('2026-11-30T13:00:00Z',8),{...options,previous:second}).proposalBudget.used,2);
  assert.throws(()=>buildReport(audit('2026-11-30T13:00:00Z'),{...options,manualProposals:[{id:'proposal:manual:extra',findingId:'manual:extra',target:'https://mathnexa.com/about',status:'awaiting-review'}]}));
  assert.throws(()=>buildReport(audit('2026-11-30T13:00:00Z'),{...options,previous:second,proposalReservations:null}));
});
test('initial and recurring limits, stable proposals, and approval preservation', () => {
  const first = buildReport(audit(), { now: new Date('2026-11-23T14:00:00Z') });
  assert.equal(first.newProposalIds.length, 3);
  first.proposals[0].status = 'owner-approved';
  const second = buildReport(audit('2026-11-30T13:00:00Z', 8), { previous: first, now: new Date('2026-11-30T14:00:00Z') });
  assert.equal(second.newProposalIds.length, 2);
  assert.equal(second.proposals[0].status, 'owner-approved');
  assert.equal(new Set(second.proposals.map(p => p.id)).size, second.proposals.length);
  assert.equal(second.comparison.comparableWeeklySnapshot, true);
});
test('network failure is not recorded as an issue resolved', () => {
  const first = buildReport(audit(), { now: new Date('2026-11-23T14:00:00Z') });
  const failed = audit('2026-11-30T13:00:00Z', 0);
  failed.complete = false;
  failed.sites[0].pages[0] = { url: 'https://mathnexa.com/', status: null, error: 'timeout' };
  const next = buildReport(failed, { previous: first, now: new Date('2026-11-30T14:00:00Z') });
  assert.equal(next.ledger[0].status, 'observed');
  assert.equal(next.proposals[0].currentObservation, 'unavailable');
  assert.equal(next.status, 'Partial');
});
test('confirmed intentional access closes the old 401 proposal with evidence and retains history', () => {
  const old = audit();
  old.findings = [{id:'https://showme.mathnexa.com/#http-401',target:'https://showme.mathnexa.com/',severity:'error',message:'HTTP 401'}];
  const previous = buildReport(old,{now:new Date('2026-11-23T14:00:00Z')});
  const nextAudit = audit('2026-11-24T13:00:00Z',0);
  nextAudit.accessChecks=[{url:'https://showme.mathnexa.com/',status:401,matched:true}];
  const next = buildReport(nextAudit,{previous,now:new Date('2026-11-24T14:00:00Z')});
  assert.equal(next.proposals[0].status,'closed-expected-access');
  assert.equal(next.ledger[0].status,'expected-access-control');
  assert.equal(next.proposalBudget.used,1);
});
test('manual reruns cannot exceed the combined weekly proposal budget', () => {
  const first = buildReport(audit(), { now: new Date('2026-11-23T14:00:00Z') });
  const repeat = buildReport(audit('2026-11-24T13:00:00Z', 8), { previous: first, now: new Date('2026-11-24T14:00:00Z') });
  assert.equal(repeat.newProposalIds.length, 0);
  assert.equal(repeat.proposalBudget.used, 3);
  const nextWeek = buildReport(audit('2026-11-30T13:00:00Z', 8), { previous: repeat, now: new Date('2026-11-30T14:00:00Z') });
  assert.equal(nextWeek.newProposalIds.length, 2);
  const nextRepeat = buildReport(audit('2026-12-01T13:00:00Z', 10), { previous: nextWeek, now: new Date('2026-12-01T14:00:00Z') });
  assert.equal(nextRepeat.newProposalIds.length, 0);
});
test('manual content and automatic findings share the cap and are retained once', () => {
  const now = new Date('2026-11-23T14:00:00Z');
  const manual = { id: 'proposal:manual:example', findingId: 'manual:example', target: 'https://mathnexa.com/homework-pdfs', status: 'prepared-awaiting-owner-review' };
  const first = buildReport(audit(), { now, manualProposals: [manual] });
  assert.equal(first.proposalBudget.used, 3);
  assert.equal(first.proposals.filter(p => p.findingId === 'manual:example').length, 1);
  const next = buildReport(audit(), { now, previous: first, manualProposals: [manual] });
  assert.equal(next.newProposalIds.length, 0);
  assert.throws(() => buildReport(audit(), { now, previous: first, manualProposals: [{ ...manual, id: 'proposal:manual:extra' }] }), /exceed/);
  const replay = buildReport(audit(), { now, mode: 'offline-replay', manualProposals: [manual] });
  assert.equal(replay.proposals.length, 0);
});
test('released manual proposal updates retained status without consuming another slot', () => {
  const manual = { id: 'proposal:manual:example', findingId: 'manual:example', target: 'https://mathnexa.com/homework-pdfs#practice-example', status: 'prepared-awaiting-owner-review' };
  const first = buildReport(audit(), { now: new Date('2026-11-23T14:00:00Z'), manualProposals: [manual] });
  const nextAudit = audit('2026-11-24T13:00:00Z');
  nextAudit.sites[0].pages.push({ url: 'https://mathnexa.com/homework-pdfs', status: 200 });
  const next = buildReport(nextAudit, { previous: first, now: new Date('2026-11-24T14:00:00Z'), manualProposals: [{ ...manual, status: 'released-verified', resolutionEvidence: 'PR #49 production verification' }] });
  const updated = next.proposals.find(p => p.id === manual.id);
  assert.equal(updated.status, 'released-verified');
  assert.equal(updated.currentObservation, 'public-page-responded');
  assert.equal(updated.resolutionEvidence, 'PR #49 production verification');
  assert.equal(next.proposalBudget.used, first.proposalBudget.used);
  assert.equal(next.newProposalIds.length, 0);
  assert.match(next.coverage.contentChanges, /release/);
});
test('sitemap failures and unexpanded indexes do not clear membership findings', () => {
  const firstAudit = audit();
  firstAudit.findings = [{ id: 'https://mathnexa.com/#sitemap-membership', target: 'https://mathnexa.com/', severity: 'warning', message: 'Missing from sitemap' }];
  const first = buildReport(firstAudit, { now: new Date('2026-11-23T14:00:00Z') });
  for (const sitemap of [{ url: 'https://mathnexa.com/sitemap.xml', status: null, error: 'timeout' }, { url: 'https://mathnexa.com/sitemap.xml', status: 200, kind: 'index' }]) {
    const nextAudit = audit('2026-11-30T13:00:00Z', 0);
    nextAudit.sites[0].sitemap = sitemap;
    const next = buildReport(nextAudit, { previous: first, now: new Date('2026-11-30T14:00:00Z') });
    assert.equal(next.ledger[0].status, 'observed');
    assert.equal(next.proposals[0].currentObservation, 'unavailable');
  }
});
test('report week boundary follows Chicago rather than UTC, including DST', () => {
  assert.equal(reportingWeek(new Date('2026-11-30T02:00:00Z')), '2026-11-23');
  assert.equal(reportingWeek(new Date('2026-11-30T06:00:00Z')), '2026-11-30');
  assert.equal(reportingWeek(new Date('2026-07-06T05:00:00Z')), '2026-07-06');
});
test('offline replay does not refresh observation time or add proposals', () => {
  const report = buildReport(audit(), { mode: 'offline-replay', now: new Date('2026-11-26T13:00:00Z') });
  assert.equal(report.freshness.ageHours, 72);
  assert.equal(report.freshness.live, false);
  assert.equal(report.audit.observedAt, '2026-11-23T13:00:00.000Z');
  assert.deepEqual(report.newProposalIds, []);
});
test('report treats public HTML-like strings as text and states unavailable metrics', () => {
  const input = audit();
  input.sites[0].pages[0].title = '<img src=x onerror=alert(1)> [click](https://bad.example) |\n#header';
  const output = renderReport(buildReport(input, { now: new Date('2026-11-26T13:00:00Z') }));
  assert.ok(!output.includes('<img'));
  assert.ok(!output.includes('[click]'));
  assert.match(output, /missing is not zero/);
});
