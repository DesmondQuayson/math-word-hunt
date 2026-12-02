// Public-safe capacity leases only. Drafts, analytics and provider costs stay private.
import { createHash } from 'node:crypto';
export const AI_REQUEST_ID = createHash('sha256').update(JSON.stringify({policy:'mathnexa-growth-v1',plan:['grade-scope','showme-relationship']})).digest('hex');
// One request identity per Chicago week. The original 2026-11-30 identity is
// kept so its consumed attempt, holds and lease can never be reopened or reused.
export const LEGACY_AI_CYCLE = '2026-11-30';
export function weeklyRequestId(cycle) {
  if (!cycleValid(cycle)) throw Error('Invalid proposal cycle');
  if (cycle < LEGACY_AI_CYCLE) throw Error('No AI requests before the original cycle');
  return cycle === LEGACY_AI_CYCLE ? AI_REQUEST_ID : createHash('sha256').update(JSON.stringify({policy:'mathnexa-growth-weekly-v1',cycle,plan:['grade-scope','showme-relationship']})).digest('hex');
}
export function proposalWeek(date) {
  if (!Number.isFinite(+date)) throw Error('Invalid proposal clock');
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  const d = new Date(`${p.year}-${p.month}-${p.day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
}
function cycleValid(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value ?? '') && proposalWeek(new Date(`${value}T18:00:00Z`)) === value;
}
export function reservedSlots(ledger, cycle) {
  if (ledger == null) return 0;
  if (ledger.schemaVersion !== 1 || Object.keys(ledger).some(k => !['schemaVersion', 'leases'].includes(k)) || !Array.isArray(ledger.leases) || ledger.leases.length > 512) throw Error('Invalid proposal reservation ledger');
  const seen = new Set(); let slots = 0;
  for (const lease of ledger.leases) {
    if (Object.keys(lease).some(k => !['requestId','cycle','slots','status','reservedAt'].includes(k)) || !/^[a-f0-9]{64}$/.test(lease.requestId ?? '') || seen.has(lease.requestId) || !cycleValid(lease.cycle) || !Number.isInteger(lease.slots) || lease.slots < 1 || lease.slots > 2 || lease.status !== 'held' || !Number.isFinite(Date.parse(lease.reservedAt)) || proposalWeek(new Date(lease.reservedAt)) !== lease.cycle) throw Error('Invalid proposal lease');
    seen.add(lease.requestId);
    if (lease.cycle === cycle) slots += lease.slots;
  }
  return slots;
}

export function capacity(report, ledger, cycle) {
  const budget = report?.proposalBudget;
  if (!cycleValid(cycle) || !cycleValid(budget?.cycle) || budget.cycle > cycle || !Number.isInteger(budget.used) || budget.used < 0 || ![2,3].includes(budget.limit) || budget.used > budget.limit) throw Error('Invalid or backwards proposal budget');
  const same = report.proposalBudget.cycle === cycle;
  const held = reservedSlots(ledger, cycle);
  const previousHeld = same ? report.proposalReservations?.used ?? 0 : 0;
  if (!Number.isInteger(previousHeld) || previousHeld < 0 || previousHeld > budget.used || held < previousHeld) throw Error('Proposal reservation rollback');
  const used = (same ? report.proposalBudget.used - previousHeld : 0) + held;
  const limit = same ? report.proposalBudget.limit : 2;
  if (![2, 3].includes(limit) || !Number.isInteger(used) || used < 0 || used > limit) throw Error('Proposal capacity exceeded');
  return { cycle, limit, used, remaining: limit - used, held };
}

export function reserveSlots(report, ledger, { requestId, cycle, slots, now }) {
  if (!Number.isFinite(Date.parse(now)) || proposalWeek(new Date(now)) !== cycle) throw Error('Reservation clock/cycle mismatch');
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
export function reserveAiPlan(previous, ledger, now) {
  const cycle=proposalWeek(now);
  reservedSlots(ledger,cycle);
  // No initial bootstrap/reset and no new weekly reservation for the same plan.
  if(!previous)throw Error('Established report required for AI reservation');
  if(cycle<LEGACY_AI_CYCLE)return ledger;
  const requestId=weeklyRequestId(cycle);
  if(ledger?.leases.some(l=>l.requestId===requestId))return ledger;
  if(capacity(previous,ledger,cycle).remaining<2)return ledger;
  return reserveSlots(previous,ledger,{requestId,cycle,slots:2,now:now.toISOString()}).ledger;
}
export function assertLeasesAppendOnly(previous,next) {
  reservedSlots(previous,'');reservedSlots(next,'');
  for(const old of previous?.leases??[]) {
    const current=next?.leases.find(l=>l.requestId===old.requestId);
    if(!current||Object.keys(old).some(k=>old[k]!==current[k]))throw Error('Proposal lease deletion/change');
  }
}
