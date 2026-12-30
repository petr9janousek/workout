// Progression: what to try next time, from your recent sessions of an exercise.
//
// How a session is read (summarize):
//   - your weight: the weight of most of your sets (on a tie, the heavier), so
//     a lighter warm-up set, a heavier first set or a drop set doesn't steer it
//   - your reps: what every set at that weight reached (the lowest)
//   - your level: an estimated max from weight × reps plus the reps you had
//     left, by RPE (RPE 8 = 2 left; without RPE, 2 assumed; plus the coach's
//     RPE correction, settings.rpeOffset), with the Epley formula: the average
//     of your sets at that weight. The weakest of them is what every set can
//     do, used to plan a new weight.
//   - a test set (the coach's rep-out set, set.test: as many reps as you
//     can, or as long as you can hold) counts for your level, not for
//     planning the next sets (testFree)
//
// "Reps, then weight" (the default; PROGRESSION_MODES):
//   - one more rep on each set at your weight, inside your rep range
//     (REP_RANGES, Settings); 2 when it felt easy (RPE 7 or less). A set at
//     your limit (RPE 9.5+) stays as it was; one far below the best catches
//     up a little
//   - at the top of the range: heavier, with the reps your level allows there
//     (about 2 left), up to 3 steps. Without RPE (reps left unknown): once
//     more first to be sure (the 2-for-2 rule), then one step. One step too
//     when your weight was a single set (the top of a ramp or pyramid)
//   - RPE showing the top of the range is already in reach: heavier now
//   - a weight step too big for now (light dumbbells): a rep more first
// "Weight only": the same reps every time, heavier once every set gets them.
// In both:
//   - most sets at RPE 9.5+: the same again; fewer reps than the time before
//     at the same weight: the better session again
//   - a clearly weaker session (level 7%+ below the one before, at the same
//     or a lighter weight, within 2 weeks) counts as an off day once: do the
//     session before again. (After a longer break a dip is normal.)
//   - two weak sessions in a row, or no progress over 4 sessions at one
//     weight: one step lighter, then build back up
// Timed holds and bodyweight reps grow in small steady steps.
//
// The coach (coach.js) can also give an exercise its own rep range for a few
// weeks (exercise.repRange until exercise.repRangeUntil), and plan a test:
// the last set of its next workout, once (settings.coachTests, planEntry).
// Hiding the coach in Settings (settings.coach false) turns all of it off.
//
// suggestNext() returns { kind, title, text, sets }:
//   kind:  'up' (heavier / longer) | 'reps' (more reps) | 'confirm' (repeat once to confirm)
//          | 'hold' (repeat) | 'down' (lighter)
//   title: what to do today, with the numbers ("One more rep: 42.5 kg × 11, 11, 11")
//   text:  why, and what comes next
//   sets:  the suggested sets for today (new, unticked). In a workout they
//          become the grey planned values (see sets.js).

import { copySets, emptySets, nextSet, newSet, val, asTarget, formatSetList, isDoneSet, mainWeight } from './sets.ts';
import { recentSessions, createEntry, createWorkout } from './workouts.ts';
import { isBigLift, typeOf } from './exercises.ts';
import { formatNumber, formatSigned, round1 } from './format.ts';
import { settingsFor, weightStepFor } from './settings.ts';
import type { SetLike } from './sets.ts';
import type { Entry, Exercise, ExercisesById, ExerciseType, ProgressionMode, RepRangeId, Session, Settings, Suggestion, Workout, WorkoutSet } from './types.ts';

// suggestNext()'s answer: today's sets are real (new, unticked) sets.
export type Suggested = Suggestion & { sets: WorkoutSet[] };
type SomeSettings = Partial<Settings>;
type NamedExercise = Pick<Exercise, 'name'> & Partial<Exercise>;
// What planning a workout needs to know: your history and settings.
export interface PlanContext {
  workouts: Workout[];
  settings: Settings;
  startedAt?: string;
}

export const PROGRESSION_MODES: { id: ProgressionMode; label: string; help: string }[] = [
  {
    id: 'double',
    label: 'Reps, then weight',
    help: 'Add reps until every set reaches the top of your rep range, then add weight; the reps start lower and build up again. What most coaches use ("double progression"). With RPE logged it moves faster when sets felt easy.',
  },
  {
    id: 'linear',
    label: 'Weight only',
    help: 'Keep the same reps every time and add weight once every set gets them. Simple, good when starting out or for sets of 5.',
  },
];

// Reps to aim for: big lifts (squats, presses, rows, pull-ups…) and the rest.
// Muscles grow about as well anywhere from ~5 to 30 reps when sets are hard;
// heavier sets (8 reps or fewer) build the most strength.
export const REP_RANGES: { id: RepRangeId; label: string; big: [number, number]; other: [number, number] }[] = [
  { id: 'standard', label: 'Standard', big: [8, 12], other: [10, 15] },
  { id: 'heavy', label: 'Heavier', big: [5, 8], other: [8, 12] },
  { id: 'light', label: 'Lighter', big: [12, 15], other: [15, 20] },
];

// The exercise's own range from the coach while it lasts, else the one in Settings.
export const repRangeIdFor = (exercise: NamedExercise | null | undefined, settings: SomeSettings = {}, now = Date.now()) =>
  exercise?.repRange && settings.coach !== false && Date.parse(exercise.repRangeUntil ?? '') > now ? exercise.repRange : settings.repRange;

export function repRangeFor(exercise: NamedExercise | null | undefined, settings: SomeSettings = {}, now = Date.now()): [number, number] {
  const range = REP_RANGES.find((r) => r.id === repRangeIdFor(exercise, settings, now)) || REP_RANGES[0];
  return isBigLift(exercise) ? range.big : range.other;
}

const TARGET_LEFT = 2; // plans aim for sets that end with about 2 reps left (RPE 8)
const OFF_DAY = 0.93; // a level 7%+ below the session before…
const OFF_DAY_WITHIN = 14 * 24 * 3600 * 1000; // …up to 2 weeks after it
const MAX_STEPS = 3; // at most this many weight steps at once…
const MAX_JUMP = 1.1; // …and at most 10% heavier (but always at least one step)
// Without a plan (the first time), a set this long asks "felt easy?" (ExerciseCard).
export const HIGH_REPS = 15;
// Reps above the plan that mean "this was easy" (ExerciseCard).
export const WAY_ABOVE = 4;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

// Reps left in the tank: by RPE (RPE 8 = 2 left) plus the RPE correction
// (reps you tend to have more than you think), or null when not logged.
// A test set without RPE went as far as it could: none left.
function repsLeft(set: SetLike, offset = 0) {
  if (val(set.rpe)) return clamp(10 - val(set.rpe) + offset, 0, 6);
  return set.test ? 0 : null;
}

// A set's estimated max: weight × (1 + (reps + reps left) / 30), the Epley
// formula, counting at most 25 reps. 0 for sets without weight.
export function setLevel(set: SetLike, offset = 0) {
  const weight = val(set.weight);
  const reps = val(set.reps);
  if (weight <= 0 || reps <= 0) return 0;
  return weight * (1 + Math.min(25, reps + (repsLeft(set, offset) ?? TARGET_LEFT)) / 30);
}

// A session's sets to plan from: a test set (as many as you could) counts
// like the set before it, so the next plan doesn't start from a max.
const testFree = (sets: WorkoutSet[]): WorkoutSet[] =>
  sets.map((s, i) => (s.test && i > 0 ? { ...s, reps: sets[i - 1].reps, time: sets[i - 1].time, rpe: sets[i - 1].rpe, test: false } : s));

// Reps at `weight` that leave about 2 in the tank, for a level.
const repsAt = (level: number, weight: number) => Math.round(30 * (level / weight - 1)) - TARGET_LEFT;

// One session, read as described at the top. Levels only for weight × reps.
// offset: the RPE correction (settings.rpeOffset).
export type Summary = ReturnType<typeof summarize>;
export function summarize(sets: WorkoutSet[], type: ExerciseType = 'weight', offset = 0) {
  const weight = mainWeight(sets);
  const atWeight = sets.filter((s) => val(s.weight) === weight);
  const main = atWeight.some((s) => !s.test) ? atWeight.filter((s) => !s.test) : atWeight;
  const rpes = main.map((s) => val(s.rpe)).filter(Boolean);
  const leveled = type === 'weight' && weight > 0;
  const levels = leveled ? atWeight.map((s) => setLevel(s, offset)) : null;
  return {
    weight,
    main,
    count: sets.length,
    reps: Math.min(...main.map((s) => val(s.reps))),
    best: Math.max(...main.map((s) => val(s.reps))),
    hardest: rpes.length ? Math.max(...rpes) : null,
    atLimit: main.filter((s) => val(s.rpe) >= 9.5).length * 2 > main.length,
    level: levels ? levels.reduce((a, b) => a + b, 0) / levels.length : null,
    floor: leveled ? Math.min(...main.map((s) => setLevel(s, offset))) : null,
  };
}

// settings: { weightStep, progression, repRange } (use settingsFor() for an
// exercise's own weight step). exercise: { name, type } (for the rep range).
export function suggestNext(sessions: Session[] | null | undefined, exercise: NamedExercise, settings: SomeSettings = {}): Suggested | null {
  if (!sessions?.length) return null;
  const type = typeOf(exercise);
  const list = (sets: SetLike[]) => formatSetList(sets, type);
  const lastSets = testFree(sessions[0].sets);

  // Timed holds and plain bodyweight reps: small steady steps.
  if (type === 'time' || type === 'reps') {
    const maxRpe = Math.max(0, ...lastSets.map((s) => val(s.rpe)));
    if (maxRpe >= 9.5) return { kind: 'hold', title: 'Same as last time: you were at your limit', text: `A set was at RPE ${formatNumber(maxRpe)}. Repeat it before going up`, sets: copySets(lastSets) };
    if (type === 'time') {
      const add = Math.max(...lastSets.map((s) => val(s.time))) >= 60 ? 10 : 5;
      const sets = copySets(lastSets).map((s) => ({ ...s, time: val(s.time) + add }));
      return { kind: 'up', title: `Hold ${add} s longer: ${list(sets)}`, text: 'Holds grow by 5 s at a time (10 s past a minute)', sets };
    }
    const sets = copySets(lastSets).map((s) => ({ ...s, reps: val(s.reps) + 1 }));
    return { kind: 'reps', title: `One more rep: ${list(sets)}`, text: 'Bodyweight exercises grow a rep at a time', sets };
  }

  // Weight × reps, and assisted/weighted (where the weight can be negative).
  const [lo, hi] = repRangeFor(exercise, settings);
  const offset = settings.coach === false ? 0 : settings.rpeOffset || 0;
  const [last, prev, before] = sessions.slice(0, 3).map((s) => summarize(s.sets, type, offset));
  const W = last.weight;
  const step = weightStepFor(W, settings);
  const even = (weight: number, reps: number) => Array.from({ length: last.count }, () => newSet({ weight, reps }));
  // These sets (copied), plus copies of the last one up to today's number of sets.
  const padded = (sets: WorkoutSet[]) => {
    const copy = copySets(sets);
    while (copy.length < last.count) copy.push(newSet(copy[copy.length - 1]));
    return copy;
  };
  const kg = (w: number) => (type === 'assisted' ? formatSigned(w, 'kg') : `${formatNumber(w)} kg`);
  // "45 kg (+2.5)" / "less assistance, −25 kg (+2.5)"
  const weightChange = (w: number) => {
    const change = `(${formatSigned(round1(w - W))})`;
    if (type !== 'assisted') return `${formatNumber(w)} kg ${change}`;
    if (w < 0) return `less assistance, ${formatSigned(w, 'kg')} ${change}`;
    if (w === 0) return 'no assistance';
    return `${formatSigned(w, 'kg')} ${change}`;
  };
  const rpeNote = last.hardest != null ? ` (RPE ${formatNumber(last.hardest)})` : '';

  // An off day: the better session before, again (once).
  const offDay = (i: number) => {
    const [a, b] = [[last, prev, before][i], [last, prev, before][i + 1]];
    const soon = Date.parse(sessions[i].date) - Date.parse(sessions[i + 1]?.date ?? '') <= OFF_DAY_WITHIN;
    return Boolean(a?.level && b?.level && soon && b.main.length > 1 && a.weight <= b.weight && a.level < b.level * OFF_DAY);
  };
  if (offDay(0) && !offDay(1)) {
    const sets = copySets(testFree(sessions[1].sets));
    return { kind: 'hold', title: `Like the time before: ${list(sets)}`, text: 'Last time was clearly weaker than the session before (off days happen), so do the better one again', sets };
  }

  // Lighter: two weak sessions in a row, or 4 sessions at one weight with no progress.
  const weak = (a: Summary, b: Summary | undefined) => (b && a.weight === b.weight && a.reps < b.reps) || (a.reps < lo && a.atLimit);
  const run: Summary[] = [];
  for (const s of sessions.slice(0, 4)) {
    const sum = summarize(s.sets, type, offset);
    if (sum.weight !== W) break;
    run.push(sum);
  }
  const score = (s: Summary) => s.level ?? s.reps;
  const twoWeak = prev && prev.weight === W && weak(last, prev) && weak(prev, before);
  const notBetter = (key: 'reps') => Math.max(run[0][key], run[1][key]) <= run[3][key];
  const stuck = run.length >= 4 && notBetter('reps') && Math.max(score(run[0]), score(run[1])) <= score(run[3]) * 1.01;
  const lighter = round1(W - step);
  if ((twoWeak || stuck) && !(type === 'weight' && lighter <= 0)) {
    const reps = last.floor ? clamp(repsAt(last.floor, lighter), lo, hi) : clamp(last.best, lo, hi);
    const why = twoWeak ? `Two harder sessions in a row at ${kg(W)}` : `No progress in 4 sessions at ${kg(W)}`;
    return { kind: 'down', title: `A bit lighter: ${weightChange(lighter)} × ${reps}, then build back up`, text: `${why}. A step back now makes the next weeks go up again`, sets: even(lighter, reps) };
  }

  // At your limit, or fewer reps than the time before: the same again.
  if (last.atLimit) {
    const sets = copySets(lastSets);
    return { kind: 'hold', title: `Same as last time: ${list(sets)}`, text: 'Most sets were at RPE 9.5 or more. Repeat it, a bit easier, before adding more', sets };
  }
  if (prev && prev.weight === W && last.reps < prev.reps) {
    const sets = padded(prev.main);
    return { kind: 'hold', title: `Like the time before: ${list(sets)}`, text: `Fewer reps than the time before at ${kg(W)}, so that again before adding more`, sets };
  }

  // Heavier by k steps, with these reps on every set.
  const heavier = (why: string, reps: number, k = 1): Suggested => {
    const w = round1(W + k * step);
    return { kind: 'up', title: `Heavier: ${weightChange(w)} × ${reps}`, text: why, sets: even(w, reps) };
  };
  // Heavier by as many steps (up to 3) as your level allows, still in the range.
  const goHeavier = (why: string) => {
    if (!last.floor) return heavier(`${why}: more weight, the reps start lower and build up again`, clamp(last.reps - 2, lo, hi));
    let k = 1;
    // One step at a time without RPE, or when your weight was a single set (a ramp or pyramid).
    const most = last.hardest == null || last.main.length < 2 ? 1 : MAX_STEPS;
    while (k < most && W + (k + 1) * step <= W * MAX_JUMP && repsAt(last.floor, W + (k + 1) * step) >= lo) k++;
    const reps = clamp(repsAt(last.floor, W + k * step), lo, hi);
    return heavier(`${why}. At ${formatNumber(round1(W + k * step))} kg about ${reps} reps leave 2 in the tank`, reps, k);
  };

  if (settings.progression === 'linear') {
    const target = last.best;
    if (last.reps < target) return { kind: 'hold', title: `Same weight: ${target} reps on every set`, text: 'Get all your reps first, then the weight goes up', sets: even(W, target) };
    const confirmed = last.hardest != null || (prev && prev.weight === W && prev.reps >= target);
    if (!confirmed) return { kind: 'confirm', title: 'Same again: once more, then heavier', text: 'All your reps done. Do it once more to be sure (or log RPE and it goes up straight away)', sets: even(W, target) };
    return heavier(`All ${target} reps on every set${rpeNote}`, target, last.hardest != null && last.hardest <= 6 ? 2 : 1);
  }

  // "Reps, then weight"
  const canDo = last.floor ? repsAt(last.floor, W) : null; // reps at this weight with ~2 left
  const easy = last.hardest != null && canDo != null && canDo >= hi;
  if (last.reps >= hi || easy) {
    // A weight step too big for now: a rep more first (up to 3 past the range).
    if (last.floor && repsAt(last.floor, W + step) < lo - 1 && last.reps < hi + 3) {
      const sets = even(W, last.reps + 1);
      return { kind: 'reps', title: `One more rep: ${list(sets)}`, text: `${kg(round1(W + step))} would be a big jump from ${kg(W)} for now, so one more rep first`, sets };
    }
    if (last.reps >= hi && last.hardest == null && !(prev && prev.weight === W && prev.reps >= hi)) {
      return { kind: 'confirm', title: 'Same again: once more, then heavier', text: `${last.reps} reps on every set, the top of ${lo}–${hi}. Do it once more to be sure (or log RPE and it goes up straight away)`, sets: even(W, last.reps) };
    }
    return goHeavier(last.reps >= hi ? `${last.reps} reps on every set, the top of ${lo}–${hi}${rpeNote}` : `It felt easy${rpeNote}: ${hi} reps were already in reach`);
  }

  // More reps on each set (2 when it felt easy, RPE 7 or less), in the range;
  // a set at your limit (RPE 9.5+) stays as it was; a set far below the best
  // catches up a little (at most 2 below it).
  const more = last.hardest != null && last.hardest <= 7 ? 2 : 1;
  const wanted = last.main.map((s) => Math.min(hi, val(s.reps) + (val(s.rpe) >= 9.5 ? 0 : more)));
  const top = Math.max(...wanted);
  const catchUp = (s: WorkoutSet, i: number) => (val(s.rpe) >= 9.5 ? wanted[i] : Math.max(wanted[i], Math.min(top - 2, val(s.reps) + 2)));
  const sets = padded(last.main.map((s, i) => ({ ...s, reps: catchUp(s, i) })));
  const goal = `At ${hi} on every set, the weight goes up`;
  const why = more > 1 ? `It felt easy (RPE ${formatNumber(last.hardest)}), so 2 more. ${goal}` : `Building reps at ${kg(W)} (aim ${lo}–${hi}). ${goal}`;
  return { kind: 'reps', title: `${more > 1 ? '2 more reps' : 'One more rep'}: ${list(sets)}`, text: why, sets };
}

// After a set of `reps` at `weight` that was easy: the weight for sets of
// `targetReps` (by estimated max), in whole weight steps, 1 to 3.
// For assisted exercises (where the formula doesn't apply): one step.
export function heavierFor(weight: number, reps: number, targetReps: number, type: ExerciseType, settings: SomeSettings) {
  const step = weightStepFor(weight, settings);
  if (type === 'assisted' || weight <= 0) return round1(weight + step);
  const wanted = (weight * (1 + reps / 30)) / (1 + targetReps / 30);
  const steps = Math.min(MAX_STEPS, Math.max(1, Math.round((wanted - weight) / step)));
  return round1(weight + steps * step);
}

// ---- Planning today's workout -------------------------------------------------
// ctx: { workouts, settings, startedAt } — startedAt keeps today's workout
// out of "last time".

// A new entry for an exercise: last time's sets with the suggestion applied
// (as grey planned values), or empty sets for an exercise done for the first time.
// `done`: when fixing an old workout, added sets count as done straight away.
// `setCount`: how many sets (from a plan); otherwise last time's count, or 3.
// A test the coach planned (settings.coachTests) makes the last set a test:
// as many reps as you can (as long as you can, for a hold), so that value is
// left empty ("max").
export function planEntry(exercise: Exercise, { workouts, settings, startedAt }: PlanContext, done = false, setCount: number | null = null): Entry {
  const sessions = recentSessions(workouts, exercise.id, startedAt);
  if (!sessions.length) return createEntry(exercise.id, emptySets(setCount || 3, done));
  const suggestion = suggestNext(sessions, exercise, settingsFor(settings, exercise))!;
  const sets = resizeSets(suggestion.sets, setCount).map((s) => (done ? { ...s, done: true } : asTarget({ ...s, done: false })));
  if (!done && testPlanned(settings, workouts, exercise.id)) {
    const last = sets[sets.length - 1];
    sets[sets.length - 1] = { ...last, test: true, target: { ...last.target, reps: null, time: null } };
  }
  return createEntry(exercise.id, sets, done ? null : suggestion);
}

// A test the coach planned for this exercise and not done yet: one asked for
// (settings.coachTests: [{ exerciseId, at }]) with no ticked test set in a
// finished workout since (ticked, with reps). Off while the coach is hidden.
export function testPlanned(settings: SomeSettings, workouts: Workout[], exerciseId: string) {
  if (settings.coach === false) return false;
  const asked = (settings.coachTests || []).find((t) => t.exerciseId === exerciseId);
  if (!asked) return false;
  return !workouts.some(
    (w) => w.finishedAt && w.startedAt >= asked.at && w.entries.some((e) => e.exerciseId === exerciseId && e.sets.some((s) => s.test && isDoneSet(s))),
  );
}

// Cut or extend (copying the last set) to `count` sets; null = leave as is.
function resizeSets(sets: WorkoutSet[], count: number | null) {
  if (!count || count === sets.length) return sets;
  if (count < sets.length) return sets.slice(0, count);
  const more = [...sets];
  while (more.length < count) more.push(nextSet(more, true));
  return more;
}

// A new workout, optionally with the exercises of an earlier one ("repeat").
// A repeat keeps the earlier one's name and plan day, so it's compared with
// it and counts as that day of the plan.
export function planWorkout(
  template: { entries: Pick<Entry, 'exerciseId' | 'extra'>[] } & Partial<Pick<Workout, 'name' | 'planId' | 'dayId'>> | null,
  exercisesById: ExercisesById,
  { workouts, settings }: PlanContext,
  startedAt = new Date().toISOString(),
): Workout {
  const entries = (template?.entries || [])
    .map((e) => ({ exercise: exercisesById.get(e.exerciseId), extra: e.extra }))
    .filter((e): e is { exercise: Exercise; extra: boolean | undefined } => Boolean(e.exercise))
    .map(({ exercise, extra }) => {
      const entry = planEntry(exercise, { workouts, settings, startedAt });
      return extra ? { ...entry, extra: true } : entry;
    });
  const { name, planId, dayId } = template || {};
  return createWorkout(entries, startedAt, { ...(name ? { name } : {}), ...(planId ? { planId, dayId } : {}) });
}
