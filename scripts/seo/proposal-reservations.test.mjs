import test from 'node:test';
import assert from 'node:assert/strict';
import { capacity, reserveSlots, reserveAiPlan, assertLeasesAppendOnly } from './proposal-reservations.mjs';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const old = { proposalBudget: { cycle: '2026-11-23', used: 3, limit: 3 } };
const request = { requestId: 'a'.repeat(64), cycle: '2026-11-30', slots: 2, now: '2026-11-30T13:00:00Z' };
test('shared protocol pins the proposal algorithm for the private coordinator', async () => {
  const contract=JSON.parse(await readFile(new URL('../../docs/seo/ai-growth-contract.json',import.meta.url)));
  const text=(await readFile(new URL('./proposal-reservations.mjs',import.meta.url),'utf8')).replace(/\r\n/g,'\n');
  assert.equal(createHash('sha256').update(text).digest('hex'),contract.proposalAlgorithmSha256);
});
test('initial exhaustion is retained; weekly slots are shared and not refunded', () => {
  assert.throws(() => reserveSlots(old, null, { ...request, cycle: '2026-11-23' }));
  const a = reserveSlots(old, null, request);
  assert.equal(capacity(old, a.ledger, request.cycle).remaining, 0);
  assert.equal(reserveSlots(old, a.ledger, request).duplicate, true);
  assert.throws(() => reserveSlots(old, a.ledger, { ...request, requestId: 'b'.repeat(64), slots: 1 }));
  const after = { proposalBudget: { cycle: request.cycle, used: 2, limit: 2 }, proposalReservations: { used: 2 } };
  assert.equal(capacity(after, a.ledger, request.cycle).used, 2);
  assert.throws(() => capacity(after, null, request.cycle));
});
test('malformed or duplicate lease identities fail closed', () => {
  const a = reserveSlots(old, null, request).ledger;
  assert.throws(() => reserveSlots(old, a, { ...request, slots: 1 }));
  assert.throws(() => capacity(old, { ...a, leases: [...a.leases, a.leases[0]] }, request.cycle));
});
test('clock rollback, non-Monday cycles, noninteger budgets and public private-data fields fail closed',()=>{
  assert.throws(()=>capacity({...old,proposalBudget:{...old.proposalBudget,cycle:'2026-12-07'}},null,request.cycle));
  assert.throws(()=>capacity({...old,proposalBudget:{...old.proposalBudget,used:NaN}},null,request.cycle));
  assert.throws(()=>reserveSlots(old,null,{...request,cycle:'2026-12-07'}));
  const ledger=reserveSlots(old,null,request).ledger;
  assert.throws(()=>capacity(old,{...ledger,privateDraft:'secret'},request.cycle));
  assert.throws(()=>capacity(old,{...ledger,leases:[{...ledger.leases[0],cost:1}]},request.cycle));
});
test('one monitor lease per week: deduplicated within a week, a new identity next week, never deleted',()=>{
  assert.equal(reserveAiPlan(old,null,new Date('2026-11-29T18:00:00Z')),null);
  const ledger=reserveAiPlan(old,null,new Date(request.now));
  assert.equal(ledger.leases.length,1);
  assert.deepEqual(reserveAiPlan(old,ledger,new Date(new Date(request.now).getTime()+86400000)),ledger);
  const next=reserveAiPlan(old,ledger,new Date('2026-12-07T13:00:00Z'));
  assert.equal(next.leases.length,2);assert.deepEqual(next.leases[0],ledger.leases[0]);assert.notEqual(next.leases[1].requestId,ledger.leases[0].requestId);
  assert.deepEqual(reserveAiPlan(old,next,new Date('2026-12-08T13:00:00Z')),next);assertLeasesAppendOnly(ledger,next);
  assert.throws(()=>assertLeasesAppendOnly(ledger,null));
  assert.throws(()=>assertLeasesAppendOnly(ledger,{...ledger,leases:[{...ledger.leases[0],slots:1}]}));
  assertLeasesAppendOnly(ledger,ledger);
});
