// The exercises the app knows: every one with a how-to (tips.ts), named as
// in the starter list, the ready-made plans and the healthy extras. A search
// offers the ones you don't have yet, to add with one tap (ExercisePicker,
// ExerciseLibrary).

import { TIP_NAMES } from './tips.ts';
import { PLAN_TEMPLATES } from './planTemplates.ts';
import { EXTRAS } from './extras.ts';
import { STARTER_EXERCISES, nameKey, nameMatches } from './exercises.ts';
import { guessMuscles } from './muscles.ts';
import type { Exercise, MuscleId } from './types.ts';

const NAMED = new Map(
  [
    ...STARTER_EXERCISES,
    ...PLAN_TEMPLATES.flatMap((t) => t.days.flatMap(([, items]) => items.map(([name]) => name))),
    ...Object.values(EXTRAS).flatMap((list) => list.map(([name]) => name)),
  ].map((name) => [nameKey(name), name]),
);

export const KNOWN_EXERCISES = TIP_NAMES.map((n) => NAMED.get(nameKey(n)) || n[0].toUpperCase() + n.slice(1)).sort((a, b) => a.localeCompare(b));

// The known exercises a search finds that you don't have yet (compared by
// nameKey, so "Hammer curls" counts as your "Hammer curl"). muscle: only
// those that work it (as guessed from the name).
export function knownToAdd(query: string, exercises: Exercise[], { muscle = null }: { muscle?: MuscleId | null } = {}) {
  if (!query.trim()) return [];
  const yours = new Set(exercises.map((e) => nameKey(e.name)));
  return KNOWN_EXERCISES.filter((n) => !yours.has(nameKey(n)) && nameMatches(n, query) && (!muscle || guessMuscles(n)[muscle] > 0));
}

// Is the typed name already an exercise, yours or a known one? Then there's
// nothing new to create.
export const isKnownName = (query: string, exercises: Exercise[]) => {
  const key = nameKey(query);
  return exercises.some((e) => nameKey(e.name) === key) || KNOWN_EXERCISES.some((n) => nameKey(n) === key);
};
