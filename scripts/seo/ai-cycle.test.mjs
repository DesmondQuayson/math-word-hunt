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
test('checked-in config binds AI reservations to the week of 2026-12-07 only', async () => {
  const c = JSON.parse(await readFile(new URL('../../docs/seo/config.json', import.meta.url)));
  assert.equal(c.aiDraftReservationsEnabled, true);
  assert.equal(c.aiDraftReservationCycle, '2026-12-07');
});
