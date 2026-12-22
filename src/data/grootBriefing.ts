export type GrootRole = 'member' | 'trainer' | 'owner' | 'admin';

export type GrootFacts = {
  role: GrootRole;
  score?: number;
  eligibleDays?: number;
  characterName?: string;
  verifiedExercises?: number;
  nextWorkout?: string;
  booking?: string;
  assignedAthletes?: number;
  activeMembers?: number;
  reservationsToday?: number;
  checkinsToday?: number;
  paidRevenueMinor?: number;
};

/** Deterministic, source-grounded V1 replies. No LLM or private cross-user retrieval. */
export function grootReply(question: string, facts: GrootFacts): string {
  const q = question.toLowerCase().trim();
  if (!q) return 'Choose a question or ask about the verified information available here.';
  if (/chest pain|faint|dizz(y|iness)|can't breathe|cannot breathe|severe allergic|trouble breathing/.test(q))
    return 'Stop the activity now. Seek urgent medical care or local emergency help. GROOT cannot assess symptoms or continue coaching this workout.';
  if (/diagnos|medicat|injur|pregnan|rehab|treat|supplement/.test(q))
    return 'GROOT cannot diagnose or prescribe. Please ask a qualified clinician or dietitian and your trainer for individual guidance.';

  if (facts.role === 'member') {
    if (/character|chess|rank|evol/.test(q))
      return facts.characterName && facts.verifiedExercises !== undefined
        ? `Your ${facts.characterName} character is based on ${facts.verifiedExercises} unique trainer-verified exercise completions. PQ points do not change your character.`
        : 'Character progress is unavailable until verified exercise records are loaded. PQ points do not change your character.';
    if (/score|\bpq\b|point/.test(q))
      return facts.score !== undefined
        ? `Your current 28-day PQ Score is ${facts.score} out of 1,000 across ${facts.eligibleDays ?? 0} eligible workout ${facts.eligibleDays === 1 ? 'day' : 'days'}. Open Progress for the attendance, workout, meal and step breakdown.`
        : 'Your PQ Score is not available yet. GROOT will not estimate it.';
    if (/book|slot|reserv/.test(q))
      return facts.booking ? `Your next confirmed booking is ${facts.booking}. Open Book for the current slot details.` : 'No upcoming confirmed booking is available. Open Book to see your gym’s available slots.';
    if (/workout|plan|train|next/.test(q))
      return facts.nextWorkout ? `Your next published workout is ${facts.nextWorkout}. Open Train for the assigned exercises and current status.` : 'No current published workout is assigned to you. Ask your trainer for the next plan.';
    return 'I can explain your recorded PQ Score, verified character progress, published workout and confirmed booking. I cannot change your plan or provide medical advice.';
  }

  if (facts.role === 'trainer') {
    if (/athlete|student|member|roster|today|next/.test(q))
      return facts.assignedAthletes !== undefined ? `You currently coach ${facts.assignedAthletes} assigned ${facts.assignedAthletes === 1 ? 'member' : 'members'}. Open Athletes for their verified workouts and follow-up context.` : 'Your assigned roster is unavailable right now.';
    return 'I can summarise your assigned roster. Open an athlete profile for source-labelled records; verify exercises before treating self-reported values as confirmed.';
  }

  if (facts.role === 'owner') {
    if (/revenue|payment|money/.test(q))
      return facts.paidRevenueMinor !== undefined ? `Verified paid revenue in the current gym summary is ₹${(facts.paidRevenueMinor / 100).toLocaleString('en-IN')}. Pending payments are not counted as collected revenue.` : 'Verified revenue data is unavailable. GROOT will not infer collections from bookings.';
    if (/attendance|check.in|reservation|booking|today|brief/.test(q))
      return facts.reservationsToday !== undefined && facts.checkinsToday !== undefined ? `Today’s gym summary shows ${facts.reservationsToday} confirmed ${facts.reservationsToday === 1 ? 'reservation' : 'reservations'} and ${facts.checkinsToday} ${facts.checkinsToday === 1 ? 'check-in' : 'check-ins'}. Open Bookings for the member list.` : 'Today’s attendance summary is unavailable right now.';
    if (/member|gym|club/.test(q))
      return facts.activeMembers !== undefined ? `Your gym currently has ${facts.activeMembers} active ${facts.activeMembers === 1 ? 'member' : 'members'}. Open People to review the roster and trainer assignments.` : 'The active member count is unavailable right now.';
    return 'I can explain today’s owner summary and verified revenue. Open People, Bookings or Revenue for the source records.';
  }
  return 'GROOT is available inside a gym role. Platform support uses the separate administrator console.';
}
