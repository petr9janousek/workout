// Exercises and their types.
//
// An exercise is a plain object:
//   { id, name, type, muscles? }
//   type:    'weight' | 'reps' | 'assisted' | 'time'   (see EXERCISE_TYPES)
//   muscles: optional { chest: 1, triceps: 0.5, … }, see muscles.ts.
//            When missing, muscles are guessed from the name.

import { newId } from './ids.ts';
import { foundAs, mainName, nameKey } from './names.ts';
import type { Exercise, ExerciseType, MuscleId, Muscles } from './types.ts';

// Anything with a name, maybe a type (an exercise, one from a file, a friend's…).
type NamedExercise = { name?: string; type?: ExerciseType } | null | undefined;

// tag: the short label in lists, for every type but the usual weight × reps
export const EXERCISE_TYPES: { id: ExerciseType; label: string; tag?: string }[] = [
  { id: 'weight', label: 'Weight × reps' }, //                         bench press: weight and reps
  { id: 'reps', label: 'Bodyweight reps', tag: 'Bodyweight' }, //      push-ups: reps only
  { id: 'assisted', label: 'Assisted / weighted ±', tag: 'Assisted ±' }, // pull-ups with − assistance or + added weight.
  //   The weight is a signed number, so going up is always progress: −30 → −25 → 0 → +5
  { id: 'time', label: 'Timed hold', tag: 'Timed' }, //                plank: seconds
];
export const typeTag = (type: ExerciseType) => EXERCISE_TYPES.find((t) => t.id === type)?.tag;

export const STARTER_EXERCISES = [
  'Bench press', 'Squat', 'Deadlift', 'Overhead press', 'Barbell row',
  'Pull-up', 'Lat pulldown', 'Seated cable row', 'Leg press', 'Romanian deadlift',
  'Hip thrust', 'Lunge', 'Leg curl', 'Leg extension', 'Calf raise',
  'Dumbbell curl', 'Triceps pushdown', 'Lateral raise', 'Incline dumbbell press', 'Push-up',
  'Plank', 'Dead hang',
];

// Guess an exercise's type from its name.
export function guessType(name = ''): ExerciseType {
  const n = mainName(name).toLowerCase();
  if (/plank|hold|\bhang\b|wall sit|l-sit|hollow|isometric/.test(n)) return 'time';
  if (/assist|band(ed)?[ -](pull-?up|chin-?up|dip)|weighted (pull|chin|dip|push)/.test(n)) return 'assisted';
  if (/cable|machine/.test(n)) return 'weight';
  if (/pull-?up|chin-?up|push-?up|\bdips?\b|sit-?up|crunch|burpee|pistol|inverted row|(leg|knee) raise|dead ?bug|bird ?dog|pull-?apart/.test(n)) return 'reps';
  if (/bodyweight|air squat|ab wheel|roll-?out|glute bridge|back extension|hyperextension|nordic|superman|donkey|clam|climber|russian twist/.test(n)) return 'reps';
  return 'weight';
}

export const typeOf = (exercise: NamedExercise): ExerciseType => exercise?.type || guessType(exercise?.name);

// Big lifts: many muscles and heavy loads (squats, deadlifts, presses, rows,
// pull-ups…). They get a longer automatic rest (see restTarget in settings.ts).
export function isBigLift(exercise: NamedExercise) {
  const n = mainName(exercise?.name).toLowerCase();
  if (/pallof|pull-?apart|face pull|calf/.test(n)) return false;
  return /squat|deadlift|bench|\bpress|\brow\b|pull-?up|chin-?up|pulldown|\bdips?\b|lunge|hip thrust/.test(n);
}

export function createExercise(name: string, type: ExerciseType = guessType(name), id = newId()): Exercise {
  return { id, name: name.trim(), type };
}

// The starter list, with fixed ids so creating it twice can't duplicate it.
export const starterExercises = () => STARTER_EXERCISES.map((name, i) => createExercise(name, guessType(name), `starter-${i}`));

// A fast lookup by id: byId.get(id) → exercise. Build it once, use it everywhere.
export const indexById = <T extends { id: string }>(items: T[]) => new Map(items.map((e) => [e.id, e]));

// Your exercises by name (exactly, else any name of the same exercise, see
// names.ts, so "Military press" doesn't become a second "Overhead press"),
// for exercises that come from elsewhere (a plan file, a partner's or friend's workout, sample data):
//   find(name) → yours, or undefined
//   findOrCreate({ name, type, muscles }) → yours, or a new one (type guessed
//     when not given), which is then also in `created`
export function exercisesByName(exercises: Exercise[]) {
  const byName = new Map<string, Exercise>();
  const byKey = new Map<string, Exercise>();
  const created: Exercise[] = [];
  function remember(exercise: Exercise) {
    byName.set(exercise.name.toLowerCase(), exercise);
    byKey.set(nameKey(exercise.name), exercise);
  }
  exercises.forEach(remember);
  const find = (name: string | null | undefined) => byName.get(String(name ?? '').toLowerCase()) ?? byKey.get(nameKey(name));
  function findOrCreate({ name, type, muscles }: { name: string; type?: ExerciseType; muscles?: Muscles }) {
    let exercise = find(name);
    if (!exercise) {
      exercise = { ...createExercise(name, type), ...(muscles ? { muscles } : {}) };
      remember(exercise);
      created.push(exercise);
    }
    return exercise;
  }
  return { find, findOrCreate, created };
}

export const exerciseName = (exercise: NamedExercise) => exercise?.name || 'Deleted exercise';

// Exercises done for the first time with a name like "Assisted pull-up" or
// "Band pull-up" start with the weight on − (assistance).
export const startsNegative = (exercise: NamedExercise) => typeOf(exercise) === 'assisted' && /assist|band/i.test(exercise?.name || '');

// Search and filter exercises: by any of its names, and/or by a muscle they
// work (main or helping; main ones first). Sorted by name otherwise.
// musclesOf: pass muscles.ts's musclesOf (kept as a parameter so this file
// doesn't depend on muscles.ts).
export function findExercises(
  exercises: Exercise[],
  { query = '', muscle = null, musclesOf }: { query?: string; muscle?: MuscleId | null; musclesOf: (e: Exercise) => Muscles },
) {
  const weight = (e: Exercise) => (muscle ? musclesOf(e)[muscle] || 0 : 1);
  const byOwnName = (e: Exercise) => Number(foundAs(e.name, query) === e.name);
  return exercises
    .filter((e) => foundAs(e.name, query) && weight(e) > 0)
    .sort((a, b) => weight(b) - weight(a) || byOwnName(b) - byOwnName(a) || a.name.localeCompare(b.name));
}
