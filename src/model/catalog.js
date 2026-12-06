// The exercises the app knows: every one with a how-to (tips.js), named as
// in the starter list, the ready-made plans and the healthy extras. A search
// offers the ones you don't have yet, to add with one tap (ExercisePicker,
// ExerciseLibrary).

import { TIP_NAMES } from './tips.js';
import { PLAN_TEMPLATES } from './planTemplates.js';
import { EXTRAS } from './extras.js';
import { STARTER_EXERCISES, nameKey, nameMatches } from './exercises.js';
import { guessMuscles } from './muscles.js';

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
export function knownToAdd(query, exercises, { muscle = null } = {}) {
  if (!query.trim()) return [];
  const yours = new Set(exercises.map((e) => nameKey(e.name)));
  return KNOWN_EXERCISES.filter((n) => !yours.has(nameKey(n)) && nameMatches(n, query) && (!muscle || guessMuscles(n)[muscle] > 0));
}

// Is the typed name already an exercise, yours or a known one? Then there's
// nothing new to create.
export const isKnownName = (query, exercises) => {
  const key = nameKey(query);
  return exercises.some((e) => nameKey(e.name) === key) || KNOWN_EXERCISES.some((n) => nameKey(n) === key);
};
