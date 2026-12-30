// Bringing data saved by older versions of the app up to date.
//
// Used when the app starts and when a backup is restored, so old backups
// keep working. Pure functions: data in, data out, no database access.
//
// Versions:
//   1 (v0.1)     exercises have no type
//   2 (v0.2–0.3) numbers in sets are saved as typed text ("62,5", "-30", "")
//   3 (v0.4)     numbers are numbers, empty is null; hints store only kind + text
//   4 (v0.5)     plans; workouts started from a plan remember name, planId, dayId

import { guessType } from '../model/exercises.ts';
import { parseNumber } from '../model/format.ts';
import type { Activity, Exercise, Plan, SettingRow, Suggestion, Workout, WorkoutSet } from '../model/types.ts';

export const SCHEMA_VERSION = 4;

// Data as any version of the app saved it: read field by field below.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Saved = Record<string, any>;
export interface SavedData {
  exercises?: Saved[];
  workouts?: Saved[];
  plans?: Saved[];
  settings?: SettingRow[];
}
export interface MigratedData {
  exercises: Exercise[];
  workouts: Workout[];
  plans: Plan[];
  settings: SettingRow[];
}

// "62,5" → 62.5, "" / "-" / undefined → null, numbers stay as they are.
const toNumber = (v: unknown): number | null => (typeof v === 'number' ? v : parseNumber(v as string | null | undefined) ?? null);

function migrateSet(set: Saved): WorkoutSet {
  return {
    id: set.id,
    weight: toNumber(set.weight),
    reps: toNumber(set.reps),
    time: toNumber(set.time),
    rpe: toNumber(set.rpe),
    done: Boolean(set.done),
    doneAt: set.doneAt ?? null,
    ...(set.test ? { test: true } : {}), // the coach's rep-out set
    // the grey plan of a set not done yet (a workout in progress, see sets.js)
    ...(set.target ? { target: set.target } : {}),
  };
}

// An activity (activities.js) keeps its own fields.
function migrateActivity(a: Saved): Activity {
  return {
    id: a.id,
    kind: 'activity',
    activity: a.activity || 'other',
    name: a.name ?? '',
    startedAt: a.startedAt,
    finishedAt: a.finishedAt ?? a.startedAt,
    minutes: toNumber(a.minutes) || 0,
    effort: a.effort || 'moderate',
    distance: toNumber(a.distance),
    calories: toNumber(a.calories),
    heartRate: toNumber(a.heartRate),
    notes: a.notes ?? '',
    entries: [],
  };
}

function migrateWorkout(workout: Saved): Workout {
  if (workout.kind === 'activity') return migrateActivity(workout);
  return {
    ...(workout.name ? { name: workout.name } : {}),
    ...(workout.planId ? { planId: workout.planId, dayId: workout.dayId } : {}),
    // training partners in a workout in progress (partner.js)
    ...(workout.partners?.length ? { partners: workout.partners.map((p: Saved) => ({ ...p, workout: migrateWorkout(p.workout) })) } : {}),
    id: workout.id,
    startedAt: workout.startedAt,
    finishedAt: workout.finishedAt ?? null,
    notes: workout.notes ?? '',
    entries: (workout.entries || []).map((entry: Saved) => ({
      id: entry.id,
      exerciseId: entry.exerciseId,
      sets: (entry.sets || []).map(migrateSet),
      suggestion: migrateSuggestion(entry.suggestion),
      ...(entry.extra ? { extra: true } : {}),
      ...(typeof entry.superset === 'string' ? { superset: entry.superset } : {}),
      ...(entry.note ? { note: String(entry.note) } : {}),
    })),
  };
}

// The hint of an exercise in a workout in progress: { kind, title, text,
// sets (the plain values, to go back to after "Same as last time"), chosen }.
// See createEntry in workouts.js. Anything else is dropped.
function migrateSuggestion(s: Saved | null | undefined): Suggestion | null {
  if (!s) return null;
  const sets = s.sets?.map(({ weight, reps, time }: Saved) => ({ weight: toNumber(weight), reps: toNumber(reps), time: toNumber(time) }));
  return {
    kind: s.kind,
    text: s.text,
    ...(s.title ? { title: s.title } : {}),
    ...(sets ? { sets } : {}),
    ...(s.chosen ? { chosen: s.chosen } : {}),
  };
}

function migrateExercise(exercise: Saved): Exercise {
  return { ...exercise, type: exercise.type || guessType(exercise.name) } as Exercise;
}

function migratePlan(plan: Saved): Plan {
  return {
    ...plan,
    days: (plan.days || []).map((d: Saved) => ({
      ...d,
      items: (d.items || []).map((i: Saved) => ({
        exerciseId: i.exerciseId,
        sets: Number(i.sets) || 3,
        ...(i.extra ? { extra: true } : {}),
        ...(typeof i.superset === 'string' ? { superset: i.superset } : {}),
      })),
    })),
  } as Plan;
}

// data: { exercises, workouts, plans, settings: [{ key, value }] }, as saved in the
// database or in a backup. Returns the same shape, up to date.
export function migrate(data: SavedData): MigratedData {
  const settings = (data.settings || []).filter((s) => s.key !== 'schemaVersion');
  return {
    exercises: (data.exercises || []).map(migrateExercise),
    workouts: (data.workouts || []).map(migrateWorkout),
    plans: (data.plans || []).map(migratePlan),
    settings: [...settings, { key: 'schemaVersion', value: SCHEMA_VERSION }],
  };
}

const schemaVersionOf = (data: SavedData) => Number((data.settings || []).find((s) => s.key === 'schemaVersion')?.value || 1);

export const needsMigration = (data: SavedData) => schemaVersionOf(data) < SCHEMA_VERSION;

