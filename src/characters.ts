export const characters = [
  { name: 'PAWN', threshold: 0, subtitle: 'Consistency & Growth', icon: '♙' },
  { name: 'KNIGHT', threshold: 201, subtitle: 'Agility & Stamina', icon: '♘' },
  { name: 'BISHOP', threshold: 501, subtitle: 'Focus & Mobility', icon: '♗' },
  { name: 'ROOK', threshold: 1501, subtitle: 'Endurance & Power', icon: '♖' },
  { name: 'MINISTER', threshold: 2501, subtitle: 'Strategy & Balance', icon: '♕' },
  { name: 'KING', threshold: 3501, subtitle: 'Leadership & Discipline', icon: '♔' },
] as const;

/** Character rank depends only on lifetime trainer-verified exercise instances. */
export function characterIndex(completedExercises: number) {
  for (let i = characters.length - 1; i >= 0; i--) if (completedExercises >= characters[i].threshold) return i;
  return 0;
}

export function nextCharacter(completedExercises: number) {
  return characters[Math.min(characterIndex(completedExercises) + 1, characters.length - 1)];
}
