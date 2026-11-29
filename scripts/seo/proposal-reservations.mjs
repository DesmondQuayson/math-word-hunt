// Public-safe capacity leases only. Drafts, analytics and provider costs stay private.
export function reservedSlots(ledger, cycle) {
  if (ledger == null) return 0;
  if (ledger.schemaVersion !== 1 || !Array.isArray(ledger.leases)) throw Error('Invalid proposal reservation ledger');
  const seen = new Set(); let slots = 0;
  for (const lease of ledger.leases) {
    if (!/^[a-f0-9]{64}$/.test(lease.requestId ?? '') || seen.has(lease.requestId) || !/^\d{4}-\d{2}-\d{2}$/.test(lease.cycle ?? '') || !Number.isInteger(lease.slots) || lease.slots < 1 || lease.slots > 2 || lease.status !== 'held') throw Error('Invalid proposal lease');
    seen.add(lease.requestId);
    if (lease.cycle === cycle) slots += lease.slots;
  }
  return slots;
}

export function capacity(report, ledger, cycle) {
  const same = report.proposalBudget.cycle === cycle;
  const held = reservedSlots(ledger, cycle);
  const previousHeld = same ? report.proposalReservations?.used ?? 0 : 0;
  if (held < previousHeld) throw Error('Proposal reservation rollback');
  const used = (same ? report.proposalBudget.used - previousHeld : 0) + held;
  const limit = same ? report.proposalBudget.limit : 2;
  if (![2, 3].includes(limit) || !Number.isInteger(used) || used < 0 || used > limit) throw Error('Proposal capacity exceeded');
  return { cycle, limit, used, remaining: limit - used, held };
}

export function reserveSlots(report, ledger, { requestId, cycle, slots, now }) {
  const next = structuredClone(ledger ?? { schemaVersion: 1, leases: [] });
  reservedSlots(next, cycle);
  const existing = next.leases.find(l => l.requestId === requestId);
  if (existing) {
    if (existing.cycle !== cycle || existing.slots !== slots) throw Error('Proposal request identity changed');
    return { ledger: next, duplicate: true };
  }
  const available = capacity(report, next, cycle);
  if (!Number.isInteger(slots) || slots < 1 || slots > available.remaining) throw Error('No shared proposal capacity');
  next.leases.push({ requestId, cycle, slots, status: 'held', reservedAt: now });
  reservedSlots(next, cycle);
  return { ledger: next, duplicate: false };
}
