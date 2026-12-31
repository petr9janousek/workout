// The exercises the app knows: every one with a how-to (tips.ts). The list
// of exercises offers the ones you don't have yet, to add with one tap
// (ExerciseFinder).

import { TIP_NAMES } from './tips.ts';
import { foundAs, nameKey } from './names.ts';
import { guessMuscles } from './muscles.ts';
import type { Exercise, MuscleId } from './types.ts';

export const KNOWN_EXERCISES = [...TIP_NAMES].sort((a, b) => a.localeCompare(b));

// The known exercises you don't have yet, under any name ("Military press"
// counts as "Overhead press"). query: only those a search finds. muscle:
// only those that work it (as guessed from the name), the main ones first.
// Found by another name: last.
export function knownToAdd(query: string, exercises: Exercise[], { muscle = null }: { muscle?: MuscleId | null } = {}) {
  const yours = new Set(exercises.map((e) => nameKey(e.name)));
  const weight = (name: string) => (muscle ? guessMuscles(name)[muscle] || 0 : 1);
  const byOwnName = (name: string) => Number(foundAs(name, query) === name);
  return KNOWN_EXERCISES.filter((n) => !yours.has(nameKey(n)) && foundAs(n, query) && weight(n) > 0).sort(
    (a, b) => weight(b) - weight(a) || byOwnName(b) - byOwnName(a),
  );
}

// Is the typed name already an exercise, yours or a known one? Then there's
// nothing new to create.
export const isKnownName = (query: string, exercises: Exercise[]) => {
  const key = nameKey(query);
  return exercises.some((e) => nameKey(e.name) === key) || KNOWN_EXERCISES.some((n) => nameKey(n) === key);
};
