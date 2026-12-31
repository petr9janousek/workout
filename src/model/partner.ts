// Training together: one phone logs a partner's sets too, then hands the
// workout over to the partner's phone.
//
//   Before: her phone makes a "pass": her name, the workout her app planned
//           for today (grey values and suggestions included), the exercises
//           in it, and just enough of her history for "last time" and
//           records. Your phone scans it and she appears in your workout.
//   During: your workout keeps her part in workout.partners (see ActiveWorkout).
//   After:  your phone makes a "hand-over" with her finished workout; her
//           phone scans it and saves it like any other workout of hers.
//
// Exercises travel by name (with type and muscles), so they come back to the
// same exercise on her phone, and ones added on your phone are matched by
// name there or created.
// To keep codes small, sets travel as short lists, [weight, reps, time, rpe],
// and entries point to an exercise by its place in `exercises` (ids are long).

import { newId } from './ids.ts';
import { newSet, shown, val, estimated1RM, emptySets } from './sets.ts';
import { createWorkout, createEntry, finishWorkout, recentSessions } from './workouts.ts';
import { startPlanDay } from './plans.ts';
import { createExercise, exercisesByName, typeOf } from './exercises.ts';
import { nameKey } from './names.ts';
import { DEFAULT_SETTINGS } from './settings.ts';
import { otherWayRound, partnerOf } from './supersets.ts';

import type { SetLike } from './sets.ts';
import type { Entry, Exercise, ExercisesById, ExerciseType, Muscles, Partner, Plan, PlanDay, Settings, Suggestion, Turn, Workout, WorkoutSet } from './types.ts';

// What travels in the codes (see the top). Codes come from another phone, so
// what's read from one is checked before it's trusted (importHandOver).
export type WireSet = (number | null)[]; // [weight, reps, time, rpe], trailing nulls left out
export interface WireExercise {
  name: string;
  type?: ExerciseType;
  muscles?: Muscles;
  weightStep?: number;
  notes?: string;
}
export interface WireEntry {
  exercise: number; // its place in `exercises`
  sets: WireSet[];
  extra?: boolean;
  superset?: string;
  note?: string;
  suggestion?: Omit<Suggestion, 'sets'> & { sets?: WireSet[] };
}
export interface WirePast {
  exercise: number;
  date: string;
  last: WireSet[];
  best: WireSet[];
}
export interface Pass {
  kind: 'pass';
  name: string;
  settings: Partial<Settings>;
  workout: { name?: string; planId?: string; dayId?: string; entries: WireEntry[] };
  exercises: WireExercise[];
  past: WirePast[];
}
export interface HandOver {
  kind: 'workout';
  to: string;
  workout: Pick<Workout, 'id' | 'startedAt' | 'finishedAt'> & { name?: string; planId?: string; dayId?: string; notes?: string; entries: WireEntry[] };
  exercises: WireExercise[];
}

type Field = 'weight' | 'reps' | 'time' | 'rpe';
const FIELDS: Field[] = ['weight', 'reps', 'time', 'rpe'];

// { weight: 60, reps: 8, time: null, rpe: null } ⇄ [60, 8]
export function setToWire(set: SetLike, fields: Field[] = FIELDS): WireSet {
  const values = fields.map((f) => (f === 'rpe' ? set.rpe : shown(set, f)) ?? null);
  while (values.length && values[values.length - 1] == null) values.pop();
  return values;
}
const wireValues = (values: WireSet = []) => Object.fromEntries(FIELDS.map((f, i) => [f, values[i] ?? null])) as Record<Field, number | null>;
const planned: Field[] = ['weight', 'reps', 'time'];

export const exerciseToWire = (e: Partial<Exercise> & { name: string }): WireExercise => ({
  name: e.name,
  type: typeOf(e),
  ...(e.muscles ? { muscles: e.muscles } : {}),
  ...(e.weightStep ? { weightStep: e.weightStep } : {}),
  ...(e.notes ? { notes: e.notes } : {}),
});

// The few sets that hold every record so far: the heaviest (with the most
// reps at that weight), the best estimated 1RM, the most reps, the longest
// hold. Beating these is the same as beating the whole history.
function recordKeepers(sets: WorkoutSet[]) {
  const most = (score: (s: WorkoutSet) => number) => sets.reduce((a, b) => (score(b) > score(a) ? b : a));
  const keepers = [
    most((s) => val(s.weight) * 1000 + val(s.reps)),
    most(estimated1RM),
    most((s) => val(s.reps)),
    most((s) => val(s.time)),
  ];
  return [...new Set(keepers)];
}

// The suggestion's own copy of the sets is left out when it's the same as
// the planned sets (it usually is).
function suggestionToWire(entry: Entry & { suggestion: Suggestion }): WireEntry['suggestion'] {
  const sets = (entry.suggestion.sets || []).map((s) => setToWire(s, planned));
  const same = JSON.stringify(sets) === JSON.stringify(entry.sets.map((s) => setToWire(s, planned)));
  return { ...entry.suggestion, sets: same ? undefined : sets };
}

// Her side, before: the pass. plan and day may be null (an empty workout).
export function makePass({
  name,
  settings,
  exercisesById,
  workouts,
  plan = null,
  day = null,
  now = new Date().toISOString(),
}: {
  name: string;
  settings: Settings;
  exercisesById: ExercisesById;
  workouts: Workout[];
  plan?: Plan | null;
  day?: PlanDay | null;
  now?: string;
}): Pass {
  const ctx = { workouts, settings };
  const workout = plan && day ? startPlanDay(plan, day, exercisesById, ctx, now) : createWorkout([], now);
  const ids = [...new Set(workout.entries.map((e) => e.exerciseId))];
  return {
    kind: 'pass',
    name,
    settings: {
      progression: settings.progression,
      repRange: settings.repRange,
      weightStep: settings.weightStep,
      restSeconds: settings.restSeconds,
      trackRpe: settings.trackRpe,
      body: settings.body,
    },
    workout: {
      ...(workout.name ? { name: workout.name, planId: workout.planId, dayId: workout.dayId } : {}),
      entries: workout.entries.map((e) => ({
        exercise: ids.indexOf(e.exerciseId),
        sets: e.sets.map((s) => setToWire(s, planned)),
        ...(e.extra ? { extra: true } : {}),
        ...(e.superset ? { superset: e.superset } : {}),
        ...(e.suggestion ? { suggestion: suggestionToWire(e as Entry & { suggestion: Suggestion }) } : {}),
      })),
    },
    exercises: ids.map((id) => exerciseToWire(exercisesById.get(id)!)),
    past: pastToWire(ids, workouts, now),
  };
}

// Just enough history of these exercises (ids) for "last time" and records:
// the last session of each, and the sets that hold its records. Entries point
// to an exercise by its place in ids. (Also for a linked friend, together.ts.)
export function pastToWire(ids: string[], workouts: Workout[], now: string): WirePast[] {
  return ids.flatMap((id, i) => {
    const sessions = recentSessions(workouts, id, now, Infinity);
    if (!sessions.length) return [];
    return [{
      exercise: i,
      date: sessions[0].date,
      last: sessions[0].sets.map((s) => setToWire(s)),
      best: recordKeepers(sessions.flatMap((s) => s.sets)).map((s) => setToWire(s)),
    }];
  });
}

// pastToWire back into a stand-in history: her last session of each
// exercise, and an old "workout" holding her record sets, which is all the
// workout screen needs for "last time" and the trophies.
// idOf(i): the exercise id for place i (or nothing, to leave it out).
export function historyFromPast(pastWire: WirePast[] = [], idOf: (i: number) => string | undefined): Workout[] {
  const past = pastWire.filter((p) => idOf(p.exercise));
  const history: Workout[] = past.map((p, i) => ({
    id: `last-${i}`, startedAt: p.date, finishedAt: p.date, notes: '',
    entries: [{ id: `last-${i}`, exerciseId: idOf(p.exercise)!, sets: p.last.map(doneSet) }],
  }));
  if (past.length) {
    const longAgo = '2000-01-01T00:00:00.000Z';
    history.push({
      id: 'records', startedAt: longAgo, finishedAt: longAgo, notes: '',
      entries: past.map((p) => ({ id: `best-${p.exercise}`, exerciseId: idOf(p.exercise)!, sets: p.best.map(doneSet) })),
    });
  }
  return history;
}

const doneSet = (values: WireSet): WorkoutSet => ({ ...newSet(wireValues(values), true), rpe: wireValues(values).rpe });
const plannedSet = (values: WireSet): WorkoutSet => ({ ...newSet(), target: Object.fromEntries(planned.map((f, i) => [f, values[i] ?? null])) });

// Your side: the partner as she joins your workout. Without a pass (she has
// no app, or no code at hand) she starts empty, with your exercises.
// The history is a stand-in made from the pass (historyFromPast).
export function partnerFromPass(pass: Partial<Pass> & { name: string }, now = new Date().toISOString()): Partner {
  const exercises: Exercise[] = (pass.exercises || []).map((e) => ({ ...e, ...createExercise(e.name, e.type) }));
  const idOf = (i: number) => exercises[i]?.id;
  const history = historyFromPast(pass.past, idOf);
  const { name, planId, dayId, entries = [] } = pass.workout || {};
  return {
    id: newId(),
    name: pass.name || 'Partner',
    settings: { ...DEFAULT_SETTINGS, ...pass.settings },
    exercises,
    history,
    workout: createWorkout(
      entries.filter((e) => idOf(e.exercise)).map((e) => {
        const suggestion = e.suggestion ? { ...e.suggestion, sets: (e.suggestion.sets || e.sets).map((v) => wireValues(v)) } : null;
        const entry = createEntry(idOf(e.exercise)!, e.sets.map(plannedSet), suggestion);
        return { ...entry, ...(e.extra ? { extra: true } : {}), ...(typeof e.superset === 'string' ? { superset: e.superset.slice(0, 12) } : {}) };
      }),
      now,
      name ? { name, planId, dayId } : {},
    ),
  };
}

// Colours for training partners' pages (you are orange); see styles/base.css.
const PARTNER_COLORS = ['var(--person-2)', 'var(--person-3)', 'var(--person-4)'];
export const partnerColor = (i: number) => PARTNER_COLORS[i % PARTNER_COLORS.length];

export const newPartner = (name: string, now?: string) => partnerFromPass({ name }, now);

// Someone who just joins your workout (no code needed): your exercises with
// as many sets each, left empty for their own weights. They pick from your
// exercises, so the names and how-to tips are the same. Supersets go the
// other way round for them: they're on the second while you're on the first.
export function joinYourWorkout(name: string, workout: Workout, now?: string): Partner {
  const partner: Partner = { ...newPartner(name, now), turns: true }; // same workout: you take turns (nextTurn)
  const entries = otherWayRound(
    workout.entries.map((e) => {
      const entry = createEntry(e.exerciseId, emptySets(e.sets.length));
      return { ...entry, ...(e.extra ? { extra: true } : {}), ...(e.superset ? { superset: e.superset } : {}) };
    }),
  );
  return { ...partner, workout: { ...partner.workout, entries, ...(workout.name ? { name: workout.name } : {}) } };
}

// What the partner can pick from: her own exercises first, then yours that
// she doesn't have.
export function partnerLibrary(partner: Partner, yourExercises: Exercise[]) {
  const names = new Set(partner.exercises.map((e) => nameKey(e.name)));
  return [...partner.exercises, ...yourExercises.filter((e) => !names.has(nameKey(e.name)))];
}

// Your side, after: her finished workout, ready to hand over, or null if she
// didn't tick anything. yourExercisesById: for exercises she did from your list.
// Finishing a workout with everyone in it: yours to save (mine, or null when
// nothing of yours was done), each partner's to hand over (waiting: outbox
// entries, see settings.outbox), and how many sets weren't ticked (skipped).
export function closeWorkout(workout: Workout, yourExercisesById: ExercisesById, finishedAt = new Date().toISOString()) {
  const partners = workout.partners || [];
  const result = finishWorkout(workout, finishedAt);
  const handOvers = partners.map((p) => handOver(p, yourExercisesById, finishedAt)).filter((h): h is HandOver => h !== null);
  const skipped = result.skipped + partners.reduce((n, p) => n + finishWorkout(p.workout).skipped, 0);
  const mine = result.workout && { ...result.workout };
  if (mine) delete mine.partners; // they go to the outbox instead
  const waiting = handOvers.map((data) => ({ id: data.workout.id, workoutId: mine?.id ?? null, data }));
  return { mine, waiting, skipped };
}

export function handOver(partner: Partner, yourExercisesById: ExercisesById, finishedAt = new Date().toISOString()): HandOver | null {
  const { workout } = finishWorkout(partner.workout, finishedAt);
  if (!workout) return null;
  const known = new Map<string, Exercise>([...yourExercisesById, ...partner.exercises.map((e): [string, Exercise] => [e.id, e])]);
  const ids = [...new Set(workout.entries.map((e) => e.exerciseId))];
  return {
    kind: 'workout',
    to: partner.name,
    workout: {
      id: workout.id,
      startedAt: workout.startedAt,
      finishedAt: workout.finishedAt,
      ...(workout.name ? { name: workout.name, planId: workout.planId, dayId: workout.dayId } : {}),
      ...(workout.notes ? { notes: workout.notes } : {}),
      entries: workout.entries.map((e) => ({
        exercise: ids.indexOf(e.exerciseId),
        sets: e.sets.map((s) => setToWire(s)),
        ...(e.note ? { note: e.note } : {}),
        ...(e.extra ? { extra: true } : {}),
        ...(e.superset ? { superset: e.superset } : {}),
      })),
    },
    exercises: ids.map((id) => exerciseToWire(known.get(id) || { name: 'Exercise' })),
  };
}

// Her side, after: the hand-over becomes one of her workouts. Exercises are
// found by name (any capitalisation), or created. The plan day counts only if
// she still has that plan. Returns { workout, created }; throws if she
// already has it (scanned twice).
export function importHandOver(data: HandOver, exercises: Exercise[], workouts: Workout[], plans: Plan[] = []) {
  if (data?.kind !== 'workout' || !data.workout?.entries) throw new Error("This isn't a workout from a training partner.");
  if (workouts.some((w) => w.id === data.workout.id)) throw new Error('You already have this workout.');
  const { findOrCreate, created } = exercisesByName(exercises);
  const ids = (data.exercises || []).map((def) => findOrCreate(def).id); // place in data.exercises → her exercise id
  const { id, startedAt, finishedAt, name, planId, dayId, notes = '' } = data.workout;
  const plan = plans.find((p) => p.id === planId && p.days.some((d) => d.id === dayId));
  const workout: Workout = {
    id, startedAt, finishedAt, notes,
    entries: data.workout.entries
      .filter((e) => ids[e.exercise])
      .map((e) => ({
        id: newId(),
        exerciseId: ids[e.exercise],
        sets: e.sets.map(doneSet),
        ...(e.extra ? { extra: true } : {}),
        ...(typeof e.superset === 'string' ? { superset: e.superset.slice(0, 12) } : {}),
        ...(e.note ? { note: String(e.note) } : {}),
      })),
    ...(name ? { name } : {}),
    ...(plan ? { planId, dayId } : {}),
  };
  return { workout, created };
}

// ---- Taking turns ---------------------------------------------------------
// Doing the same workout (joinYourWorkout), you share the machine: after you
// tick a set it's her turn on that exercise, then yours again. workout.turn
// says whose turn it is: { person, exercise, label, at }
//   person:   'me' or a partner's id; exercise: the name in lower case (so
//             it matches across your and her exercises); label: as shown;
//   at:       when the turn started (the screen switches pages on a new one).

// The entry (its index) with a set that became ticked between two versions
// of a workout's entries, or -1 (nothing newly ticked; unticking doesn't count).
export function newlyTickedAt(before: Entry[], after: Entry[]) {
  const wasDone = new Set(before.flatMap((e) => e.sets.filter((s) => s.done).map((s) => s.id)));
  return after.findIndex((e) => e.sets.some((s) => s.done && !wasDone.has(s.id)));
}


// One person's changed workout ('me' or a partner's id), put into the shared
// workout. Doing the same workout, partners take turns (`turns`): a newly
// ticked set by you or one of them makes it the next person's turn on that
// exercise (workout.turn, see nextTurn). In a superset, it's the next
// person's turn on either of its two (they do them the other way round).
// nameOf(personId, exerciseId) → that person's name for the exercise.
// One person among those taking turns: their entries, and their names for exercises.
interface TurnTaker {
  id: string;
  entries: Entry[];
  nameOf: (exerciseId: string) => string | undefined;
}

export function changeFor(
  workout: Workout,
  personId: string,
  changed: Workout,
  nameOf: (personId: string, exerciseId: string) => string | undefined,
  at?: string,
): Workout {
  const partners = workout.partners || [];
  const mine = personId === 'me';
  const before = mine ? workout : partners.find((x) => x.id === personId)!.workout;
  const next = mine ? changed : { ...workout, partners: partners.map((x) => (x.id === personId ? { ...x, workout: changed } : x)) };
  const turnTakers = next.partners?.filter((x) => x.turns) || [];
  const tickedAt = turnTakers.length && (mine || turnTakers.some((x) => x.id === personId)) ? newlyTickedAt(before.entries, changed.entries) : -1;
  if (tickedAt < 0) return next;
  const group: TurnTaker[] = [{ id: 'me', entries: next.entries }, ...turnTakers.map((x) => ({ id: x.id, entries: x.workout.entries }))].map((g) => ({
    ...g,
    nameOf: (id: string) => nameOf(g.id, id),
  }));
  const names = [tickedAt, partnerOf(changed.entries, tickedAt)].filter((i) => i >= 0).map((i) => nameOf(personId, changed.entries[i].exerciseId));
  return { ...next, turn: names[0] ? nextTurn(group, personId, names.filter((n): n is string => Boolean(n)), at) : null };
}

// After `personId` ticked a set of `exerciseName`: whose turn is next, going
// round people in order, among those with an unticked set of it; null when
// nobody else has one (then it's just a normal rest).
// A superset's two names (an array): their turn on the one of the two with
// fewer sets done (the first of them in their order when it's even).
// people: [{ id, entries, nameOf(exerciseId) }] in order, you first.
export function nextTurn(people: TurnTaker[], personId: string, exerciseName: string | string[], at = new Date().toISOString()): Turn | null {
  const given = [exerciseName].flat();
  const names = given.map((n) => n.toLowerCase());
  const start = people.findIndex((p) => p.id === personId);
  const done = (e: Entry) => e.sets.filter((s) => s.done).length;
  for (let k = 1; k <= people.length; k++) {
    const p = people[(start + k) % people.length];
    if (p.id === personId) continue;
    const left = p.entries.filter((e) => names.includes(p.nameOf(e.exerciseId)?.toLowerCase() ?? '') && e.sets.some((s) => !s.done));
    const e = left.reduce<Entry | null>((best, x) => (best && done(best) <= done(x) ? best : x), null);
    if (e) {
      const exercise = (p.nameOf(e.exerciseId) ?? '').toLowerCase();
      return { person: p.id, exercise, label: given[names.indexOf(exercise)], at };
    }
  }
  return null;
}
