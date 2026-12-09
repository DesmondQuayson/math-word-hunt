import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { aiReservationAllowed } from './ai-cycle.mjs';
test('AI lease reservation is allowed only in the single owner-approved week', () => {
  const c = { aiDraftReservationsEnabled: true, aiDraftReservationCycle: '2026-12-07' };
  assert.equal(aiReservationAllowed(c, '2026-12-07T13:05:00Z'), true);
  assert.equal(aiReservationAllowed(c, '2026-12-13T23:00:00Z'), true);
  assert.equal(aiReservationAllowed(c, '2026-12-14T13:05:00Z'), false);
  assert.equal(aiReservationAllowed(c, '2026-12-02T13:05:00Z'), false);
  assert.equal(aiReservationAllowed({ ...c, aiDraftReservationsEnabled: false }, '2026-12-07T13:05:00Z'), false);
  assert.equal(aiReservationAllowed({ aiDraftReservationsEnabled: true }, '2026-12-07T13:05:00Z'), false);
  assert.equal(aiReservationAllowed({ aiDraftReservationsEnabled: true, aiDraftReservationCycle: 'weekly' }, '2026-12-21T13:05:00Z'), true);
  assert.equal(aiReservationAllowed({ aiDraftReservationsEnabled: false, aiDraftReservationCycle: 'weekly' }, '2026-12-21T13:05:00Z'), false);
  assert.equal(aiReservationAllowed({ aiDraftReservationsEnabled: true, aiDraftReservationCycle: 'monthly' }, '2026-12-21T13:05:00Z'), false);
});
test('checked-in config binds AI reservations to one approved week, or to weekly only with owner-approved topics', async () => {
  const c = JSON.parse(await readFile(new URL('../../docs/seo/config.json', import.meta.url)));
  assert.equal(c.aiDraftReservationsEnabled, true);
  // Weekly reservations would hold both shared weekly proposals every week, so they are allowed
  // only while the owner-approved topic catalog has something left to draft (2026-12-08).
  if (c.aiDraftReservationCycle === 'weekly') {
    const topics = JSON.parse(await readFile(new URL('../../docs/seo/ai-topics.json', import.meta.url)));
    assert.ok(Number.isFinite(Date.parse(topics.approvedAt)) && typeof topics.approvedBy === 'string' && topics.approvedBy.trim());
    assert.ok(topics.items.some((t) => t.status === 'approved'));
  } else assert.equal(c.aiDraftReservationCycle, '2026-12-07');
});
