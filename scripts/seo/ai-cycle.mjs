import { proposalWeek } from './proposal-reservations.mjs';
// Owner-approved AI drafting holds both shared weekly proposals. A named Chicago week reserves
// only in that week, so a forgotten disable wastes nothing. 'weekly' (owner approval 2026-12-09)
// reserves only while an owner-approved topic is still unpublished (topicsLeft), so the proposals
// return to SEO findings once the approved topics are used. A manual proposal that is not yet in
// the previous report always goes first: the AI waits that week instead of the report failing
// (which would also stop the private report dispatch that follows it).
export function aiReservationAllowed(config, observedAt, { topicsLeft = 0, manualPending = 0 } = {}) {
  if (config?.aiDraftReservationsEnabled !== true) return false;
  if (manualPending > 0) return false;
  const cycle = config.aiDraftReservationCycle;
  if (cycle === 'weekly') return topicsLeft > 0;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cycle ?? '')) return false;
  return proposalWeek(new Date(observedAt)) === cycle;
}

// Same rule as buildReport: a manual proposal whose id is not in the previous report needs a free slot.
export function pendingManualProposals(config, previous) {
  const known = new Set((previous?.proposals ?? []).map((p) => p.id));
  return (config?.manualProposals ?? []).filter((p) => !known.has(p.id)).length;
}
