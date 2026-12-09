import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { aiReservationAllowed, pendingManualProposals } from './ai-cycle.mjs';
import { unpublishedTopics, validateCatalog, TARGETS } from './publish/apply.mjs';
test('AI lease reservation is allowed only in the single owner-approved week', () => {
  const c = { aiDraftReservationsEnabled: true, aiDraftReservationCycle: '2026-12-07' };
  assert.equal(aiReservationAllowed(c, '2026-12-07T13:05:00Z'), true);
  assert.equal(aiReservationAllowed(c, '2026-12-13T23:00:00Z'), true);
  assert.equal(aiReservationAllowed(c, '2026-12-14T13:05:00Z'), false);
  assert.equal(aiReservationAllowed(c, '2026-12-02T13:05:00Z'), false);
  assert.equal(aiReservationAllowed({ ...c, aiDraftReservationsEnabled: false }, '2026-12-07T13:05:00Z'), false);
  assert.equal(aiReservationAllowed({ aiDraftReservationsEnabled: true }, '2026-12-07T13:05:00Z'), false);
  assert.equal(aiReservationAllowed({ aiDraftReservationsEnabled: true, aiDraftReservationCycle: 'monthly' }, '2026-12-21T13:05:00Z', { topicsLeft: 4 }), false);
});
test('weekly reservations hold the shared proposals only while an approved topic is unpublished', () => {
  const w = { aiDraftReservationsEnabled: true, aiDraftReservationCycle: 'weekly' };
  assert.equal(aiReservationAllowed(w, '2026-12-21T13:05:00Z', { topicsLeft: 2 }), true);
  assert.equal(aiReservationAllowed(w, '2026-12-21T13:05:00Z', { topicsLeft: 0 }), false);
  assert.equal(aiReservationAllowed(w, '2026-12-21T13:05:00Z'), false);
  assert.equal(aiReservationAllowed({ ...w, aiDraftReservationsEnabled: false }, '2026-12-21T13:05:00Z', { topicsLeft: 2 }), false);
});
test('a new manual proposal goes first: the AI waits a week instead of the report failing', () => {
  const config = { aiDraftReservationsEnabled: true, aiDraftReservationCycle: 'weekly', manualProposals: [{ id: 'proposal:manual:a' }, { id: 'proposal:manual:b' }] };
  const previous = { proposals: [{ id: 'proposal:manual:a' }, { id: 'proposal:finding:x' }] };
  assert.equal(pendingManualProposals(config, previous), 1);
  assert.equal(pendingManualProposals({ ...config, manualProposals: [{ id: 'proposal:manual:a' }] }, previous), 0);
  assert.equal(pendingManualProposals({ aiDraftReservationsEnabled: true }, previous), 0);
  assert.equal(aiReservationAllowed(config, '2026-12-21T13:05:00Z', { topicsLeft: 2, manualPending: 1 }), false);
  assert.equal(aiReservationAllowed({ aiDraftReservationsEnabled: true, aiDraftReservationCycle: '2026-12-07' }, '2026-12-07T13:05:00Z', { manualPending: 1 }), false);
});
test('an approved topic stops counting once its fixed section is on its own page', () => {
  const catalog = { schemaVersion: 1, policy: 'owner-approved-topics-v1', approvedAt: '2026-12-09T03:05:28Z', approvedBy: 'owner in chat (fixture)', items: [
    { id: 'grade-scope-2026-12-07', slot: 'grade-scope', status: 'closed' },
    { id: 'about-one-topic', slot: 'grade-scope', heading: 'About one topic', status: 'approved' },
    { id: 'prep-one-topic', slot: 'showme-relationship', heading: 'Prep one topic', status: 'approved' },
    { id: 'prep-later-topic', slot: 'showme-relationship', heading: 'Prep later topic', status: 'proposed' }] };
  const empty = { [TARGETS.about]: '', [TARGETS.prep]: '' };
  assert.deepEqual(unpublishedTopics(catalog, empty).map((t) => t.id), ['about-one-topic', 'prep-one-topic']);
  assert.deepEqual(unpublishedTopics(catalog, { ...empty, [TARGETS.about]: '<h2 id="ai-about-one-topic">' }).map((t) => t.id), ['prep-one-topic']);
  // The marker counts only on the topic's own page; the section's aria-labelledby alone is not the marker.
  assert.deepEqual(unpublishedTopics(catalog, { ...empty, [TARGETS.prep]: '<h2 id="ai-about-one-topic">', [TARGETS.about]: '<section aria-labelledby="ai-about-one-topic">' }).map((t) => t.id), ['about-one-topic', 'prep-one-topic']);
  assert.deepEqual(unpublishedTopics(catalog, { [TARGETS.about]: 'id="ai-about-one-topic"', [TARGETS.prep]: 'id="ai-prep-one-topic"' }), []);
  assert.deepEqual(unpublishedTopics({ ...catalog, approvedAt: null }, empty), []);
  assert.deepEqual(unpublishedTopics({ ...catalog, policy: 'other' }, empty), []);
});
test('checked-in config binds AI reservations to one approved week, or to weekly with a well-formed topic catalog', async () => {
  const c = JSON.parse(await readFile(new URL('../../docs/seo/config.json', import.meta.url)));
  assert.equal(c.aiDraftReservationsEnabled, true);
  // Weekly leases are also gated at run time by an approved, still-unpublished topic (see run.mjs),
  // so this check stays true after the topics are used and never fails the Monday run on its own.
  if (c.aiDraftReservationCycle === 'weekly') {
    const topics = JSON.parse(await readFile(new URL('../../docs/seo/ai-topics.json', import.meta.url)));
    assert.deepEqual(validateCatalog(topics), []);
  } else assert.equal(c.aiDraftReservationCycle, '2026-12-07');
});
