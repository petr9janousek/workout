// Personal records: a set that beats every earlier set of the same exercise.
//
//   weight × reps:  heavier than ever, or a higher estimated 1RM
//                   (more reps at a weight, e.g. 60×8 → 60×9)
//   bodyweight:     more reps than ever in one set
//   timed hold:     longer than ever
//   assisted ±:     a better load (less assistance or more added weight),
//                   or more reps at your best load
//
// One trophy per exercise in a workout: the best of its record sets (a
// better set later moves it there), so a little more each set doesn't make
// three. The first time you do an exercise there's nothing to beat, so no
// records.

import { estimated1RM, isDoneSet, val } from './sets.js';
import { recentSessions, finishedWorkouts } from './workouts.js';
import { typeOf } from './exercises.js';
import { DAY } from './calendar.js';

const EMPTY = { weight: -Infinity, oneRM: 0, reps: 0, time: 0, repsAtTop: 0 };

// The best so far, after adding one more set.
function addToBest(best, set) {
  const weight = val(set.weight);
  return {
    weight: Math.max(best.weight, weight),
    oneRM: Math.max(best.oneRM, estimated1RM(set)),
    reps: Math.max(best.reps, val(set.reps)),
    time: Math.max(best.time, val(set.time)),
    repsAtTop: weight > best.weight ? val(set.reps) : weight === best.weight ? Math.max(best.repsAtTop, val(set.reps)) : best.repsAtTop,
  };
}

const bestOf = (sets) => sets.reduce(addToBest, EMPTY);

// Does this set beat the best so far?
function beats(set, best, type) {
  if (type === 'time') return val(set.time) > best.time;
  if (type === 'reps') return val(set.reps) > best.reps;
  const weight = val(set.weight);
  if (type === 'assisted') return weight > best.weight || (weight === best.weight && val(set.reps) > best.repsAtTop);
  if (weight <= 0 || !val(set.reps)) return false;
  return weight > best.weight || estimated1RM(set) > best.oneRM + 0.01;
}

// How strong a set is, to pick the best of several records: [main, then].
function strength(set, type) {
  if (type === 'time') return [val(set.time), 0];
  if (type === 'reps') return [val(set.reps), 0];
  if (type === 'assisted') return [val(set.weight), val(set.reps)];
  return [estimated1RM(set), val(set.weight)];
}
const stronger = (a, b, type) => {
  const [x, y] = [strength(a, type), strength(b, type)];
  return x[0] > y[0] || (x[0] === y[0] && x[1] > y[1]);
};

// The id of the record set in a list of sets (the best one, see above),
// given all earlier sets: a Set with one id, or empty.
export function recordSetIds(sets, earlierSets, type) {
  if (!earlierSets.length) return new Set();
  const best = bestOf(earlierSets);
  const top = sets.filter((s) => isDoneSet(s) && beats(s, best, type)).reduce((a, s) => (a && !stronger(s, a, type) ? a : s), null);
  return new Set(top ? [top.id] : []);
}

// Every set of an exercise in finished workouts that started before `beforeIso`.
export const setsBefore = (workouts, exerciseId, beforeIso) =>
  recentSessions(workouts, exerciseId, beforeIso, Infinity).flatMap((s) => s.sets);

// The record sets of a workout: [{ exerciseId, set }, …] in workout order.
export function workoutRecords(workout, workouts, exercisesById) {
  return workout.entries.flatMap((entry) => {
    const type = typeOf(exercisesById.get(entry.exerciseId));
    const ids = recordSetIds(entry.sets, setsBefore(workouts, entry.exerciseId, workout.startedAt), type);
    return entry.sets.filter((s) => ids.has(s.id)).map((set) => ({ exerciseId: entry.exerciseId, set }));
  });
}

// How many records a workout has, over all its exercises.
export const countRecords = (workout, workouts, exercisesById) => workoutRecords(workout, workouts, exercisesById).length;

// Records from workouts in the last `days` days, newest workout first:
// [{ workout, exerciseId, set }, …]
export function recentRecords(workouts, exercisesById, days = 7, now = Date.now()) {
  const since = now - days * DAY;
  return finishedWorkouts(workouts)
    .filter((w) => !w.kind && Date.parse(w.startedAt) >= since)
    .flatMap((workout) => workoutRecords(workout, workouts, exercisesById).map((r) => ({ workout, ...r })));
}
