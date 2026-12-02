import { proposalWeek } from './proposal-reservations.mjs';
// Owner-approved AI drafting is bound to one named Chicago week. Any other week
// (including after a forgotten disable) reserves nothing, so no slots are wasted.
export function aiReservationAllowed(config, observedAt) {
  if (config?.aiDraftReservationsEnabled !== true) return false;
  const cycle = config.aiDraftReservationCycle;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cycle ?? '')) return false;
  return proposalWeek(new Date(observedAt)) === cycle;
}
