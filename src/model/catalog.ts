// Every exercise: yours, and the others the app knows (each has a how-to in
// tips.ts). To the user it's one list. One of the app's is stored as yours
// only once you use it: in a workout or a plan, with a note, or edited
// (keepExercise and updateExercise in DataProvider).

import { TIP_NAMES } from './tips.ts';
import { nameKey } from './names.ts';
import { createExercise, guessType } from './exercises.ts';
import type { Exercise } from './types.ts';

export const KNOWN_EXERCISES = [...TIP_NAMES].sort((a, b) => a.localeCompare(b));

// The app's exercise by its name. Its id comes from the name, so its page
// keeps its address when it becomes yours. (If you renamed that one, its id
// is taken, and the app's gets another.)
function appExercise(name: string, taken: Set<string>): Exercise {
  let id = `app-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  while (taken.has(id)) id += '-2';
  return createExercise(name, guessType(name), id);
}

// Yours, then the app's that you don't have under any name ("Military press"
// counts as "Overhead press").
export function allExercises(yours: Exercise[]): Exercise[] {
  const names = new Set(yours.map((e) => nameKey(e.name)));
  const ids = new Set(yours.map((e) => e.id));
  return [...yours, ...KNOWN_EXERCISES.filter((n) => !names.has(nameKey(n))).map((n) => appExercise(n, ids))];
}

export const exerciseById = (id: string, yours: Exercise[]) => yours.find((e) => e.id === id) ?? allExercises(yours).find((e) => e.id === id);

// Is there an exercise with this name (or another name of the same one)?
export const hasName = (name: string, exercises: Exercise[]) => exercises.some((e) => nameKey(e.name) === nameKey(name));

// Can it be deleted? One the app knows would still be in the list, so only
// if you have it twice.
export const canDelete = (exercise: Exercise, yours: Exercise[]) => {
  const others = yours.filter((e) => e.id !== exercise.id);
  return others.length < yours.length && (hasName(exercise.name, others) || !KNOWN_EXERCISES.some((n) => nameKey(n) === nameKey(exercise.name)));
};
