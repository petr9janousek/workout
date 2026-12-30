// Sets: one line of a workout, e.g. 60 kg × 8.
//
// A set is a plain object:
//   { id, weight, reps, time, rpe, done, doneAt, target? }
//   weight, reps, time (seconds), rpe: numbers, or null when empty
//   done:   ticked ✓ (only done sets count)
//   doneAt: when it was ticked (ISO date text), drives the rest timer
//   target: { weight, reps, time } the plan for a set not done yet (from last
//           time + the suggestion, or from the set above). Shown grey in the
//           empty fields; ticking the set fills the empty fields from it.
//           Finished workouts don't keep it.

import { newId } from './ids.ts';
import { formatNumber, formatSeconds, formatSigned } from './format.ts';
import type { ExerciseType, SetValues, WorkoutSet } from './types.ts';

// A set or anything shaped like one (planned values, a set from a file…).
export type SetLike = Partial<WorkoutSet>;
export type Field = keyof SetValues;

// null-safe number: empty fields count as 0 in calculations.
export const val = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? n : 0);

// A new set. Only the values are taken from `from`; RPE and done always start fresh.
export function newSet(from: SetLike = {}, done = false): WorkoutSet {
  return {
    id: newId(),
    weight: from.weight ?? null,
    reps: from.reps ?? null,
    time: from.time ?? null,
    rpe: null,
    done,
    doneAt: null,
  };
}

export const copySets = (sets: SetLike[], done = false) => sets.map((s) => newSet(s, done));

const VALUE_FIELDS: Field[] = ['weight', 'reps', 'time'];

// What a field shows: your own value, or else the planned one.
export const shown = (set: SetLike, field: Field): number | null => set[field] ?? set.target?.[field] ?? null;

// The set as a plan: its values move into `target` (grey until confirmed).
// (A test set keeps its reps or time open: as many / as long as you can.)
const OPEN_IN_TEST: Field[] = ['reps', 'time'];
export const asTarget = (set: WorkoutSet): WorkoutSet => ({
  ...set,
  weight: null, reps: null, time: null,
  target: Object.fromEntries(VALUE_FIELDS.map((f) => [f, set.test && OPEN_IN_TEST.includes(f) ? null : shown(set, f)])),
});

// Ticking a set: empty fields take the planned values.
export const tickSet = (set: WorkoutSet, doneAt = new Date().toISOString()): WorkoutSet => ({
  ...set,
  ...Object.fromEntries(VALUE_FIELDS.map((f) => [f, shown(set, f)])),
  done: true,
  doneAt,
});

// A set without its plan, for saving a finished workout.
export const withoutTarget = ({ target, ...set }: WorkoutSet): WorkoutSet => set; // eslint-disable-line @typescript-eslint/no-unused-vars

// You typed `value` into `field` of set number `index`: the sets below that
// aren't done and have no value of their own get it as their plan.
// (Fill in the first set of a new exercise and the rest follow.)
export function planBelow(sets: WorkoutSet[], index: number, field: string, value: number | null | undefined): WorkoutSet[] {
  if (!isField(field) || value == null) return sets;
  // (A test set keeps its reps or time open.)
  const open = (s: WorkoutSet) => !s.done && s[field] == null && !(s.test && OPEN_IN_TEST.includes(field));
  return sets.map((s, i) => (i > index && open(s) ? { ...s, target: { ...s.target, [field]: value } } : s));
}

const isField = (f: string): f is Field => (VALUE_FIELDS as string[]).includes(f);

export const emptySets = (count = 3, done = false) => Array.from({ length: count }, () => newSet({}, done));

// One more set like the one before it: as a plan during a workout, or with
// real values when fixing a finished workout (done).
export function nextSet(sets: SetLike[], done = false): WorkoutSet {
  const last: SetLike = sets[sets.length - 1] || {};
  const values = Object.fromEntries(VALUE_FIELDS.map((f) => [f, shown(last, f)]));
  return done ? newSet(values, true) : asTarget(newSet(values));
}

// The weight of most sets (on a tie, the heavier): "your weight" that day, so
// a lighter warm-up set, a heavier first set or a drop set doesn't steer it.
export function mainWeight(sets: SetLike[]): number {
  const counts = new Map<number, number>();
  for (const s of sets) counts.set(val(s.weight), (counts.get(val(s.weight)) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 0;
}

// A set counts once it's ticked and has reps or a time.
export const isDoneSet = (set: SetLike) => Boolean(set.done) && (val(set.reps) > 0 || val(set.time) > 0);

// "60 kg × 8 (RPE 8)", "12 reps", "45 s", "−20 kg × 8".
export function formatSet(set: SetLike, type: ExerciseType = 'weight') {
  let text: string;
  const w = val(set.weight);
  const reps = val(set.reps);
  if (type === 'time') text = formatSeconds(set.time);
  else if (type === 'assisted') text = `${formatSigned(w, 'kg')} × ${reps}`;
  else if (type === 'reps' || !w) text = `${reps} reps`;
  else text = `${formatNumber(w)} kg × ${reps}`;
  return set.rpe ? `${text} (RPE ${formatNumber(set.rpe)})` : text;
}

// Several sets in one short line, sets of the same weight grouped:
// "42.5 kg × 10, 10, 9 (RPE 8)", "40 kg × 10 · 42.5 kg × 8, 8", "12, 10 reps",
// "45 s, 40 s". The RPE shown is the hardest set's.
export function formatSetList(sets: SetLike[], type: ExerciseType = 'weight') {
  if (!sets.length) return '';
  const rpe = Math.max(0, ...sets.map((s) => val(s.rpe)));
  const tail = rpe ? ` (RPE ${formatNumber(rpe)})` : '';
  if (type === 'time') return sets.map((s) => formatSeconds(s.time)).join(', ') + tail;
  if (type === 'reps') return `${sets.map((s) => val(s.reps)).join(', ')} reps${tail}`;
  const groups: { weight: number; reps: number[] }[] = [];
  for (const s of sets) {
    const w = val(s.weight);
    const last = groups[groups.length - 1];
    if (last?.weight === w) last.reps.push(val(s.reps));
    else groups.push({ weight: w, reps: [val(s.reps)] });
  }
  const weightText = (w: number) => (type === 'assisted' ? formatSigned(w, 'kg') : w ? `${formatNumber(w)} kg` : null);
  return (
    groups.map((g) => (weightText(g.weight) ? `${weightText(g.weight)} × ${g.reps.join(', ')}` : `${g.reps.join(', ')} reps`)).join(' · ') + tail
  );
}

// Is `set` better (+1), worse (−1) or the same (0) as `prev` from last time?
export function compareSets(set: SetLike, prev: SetLike | null | undefined, type: ExerciseType) {
  if (!prev) return 0;
  const cmp = (field: Field) => Math.sign(val(shown(set, field)) - val(prev[field]));
  if (type === 'time') return cmp('time');
  if (type === 'reps') return cmp('reps');
  return cmp('weight') || cmp('reps');
}

// Estimated one-rep max (Epley formula), to compare 60 kg × 10 with 70 kg × 5.
export function estimated1RM(set: SetLike) {
  const w = val(set.weight);
  const r = val(set.reps);
  if (w <= 0 || !r) return 0;
  return r === 1 ? w : w * (1 + r / 30);
}
