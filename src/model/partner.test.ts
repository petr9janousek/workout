// Tests for partner.ts and transfer.ts: logging a training partner's sets on
// your phone and handing the workout over to hers.

import { describe, it, expect } from 'vitest';
import type { HandOver } from './partner.ts';
import { makePass, partnerFromPass, newPartner, joinYourWorkout, partnerLibrary, handOver, closeWorkout, importHandOver, setToWire, newlyTickedAt, nextTurn, changeFor } from './partner.ts';
import { pack, unpack } from '../data/transfer.ts';
import { createExercise, indexById } from './exercises.ts';
import { createDay, createPlan, startPlanDay } from './plans.ts';
import { DEFAULT_SETTINGS } from './settings.ts';
import { lastSession, finishedWorkouts } from './workouts.ts';
import { setsBefore, recordSetIds } from './records.ts';
import { tickSet } from './sets.ts';
import { aPartner, aSet, anEntry, aWorkout } from './testing.ts';
import type { Settings, Workout, WorkoutSet } from './types.ts';

// Her phone: a plan day with hip thrusts and push-ups, and three sessions.
const thrust = createExercise('Hip thrust');
const pushUp = createExercise('Push-up', 'reps');
const day = createDay('Glutes', [{ exerciseId: thrust.id, sets: 3 }, { exerciseId: pushUp.id, sets: 2, extra: true }]);
const plan = createPlan('Her plan', [day]);
const set = (weight: number | null, reps: number, rpe: number | null = null) => aSet({ id: Math.random() + '', weight, reps, rpe, done: true });
const session = (date: string, thrustSets: WorkoutSet[], pushUps: WorkoutSet[]): Workout => ({
  id: date, startedAt: date, finishedAt: date, notes: '', planId: plan.id, dayId: day.id,
  entries: [{ id: 'a' + date, exerciseId: thrust.id, sets: thrustSets }, { id: 'b' + date, exerciseId: pushUp.id, sets: pushUps }],
});
const herWorkouts = [
  session('2026-10-01T17:00:00Z', [set(50, 6), set(45, 10)], [set(null, 12)]), // the records: 50 kg and 12 push-ups
  session('2026-10-08T17:00:00Z', [set(45, 10), set(45, 10)], [set(null, 10)]),
  session('2026-10-15T17:00:00Z', [set(45, 10), set(45, 10, 8)], [set(null, 11)]),
];
const herSettings: Settings = { ...DEFAULT_SETTINGS, body: 'female', progression: 'double' };
const pass = () => makePass({ name: 'Anna', settings: herSettings, exercisesById: indexById([thrust, pushUp]), workouts: herWorkouts, plan, day, now: '2026-10-20T17:00:00Z' });

describe('Before: her code', () => {
  it("carries her plan day as her own app would start it: grey values and the suggestion", () => {
    const partner = partnerFromPass(pass(), '2026-10-20T17:05:00Z');
    const [t, p] = partner.workout.entries;
    expect(partner.name).toBe('Anna');
    expect(partner.workout.name).toBe('Glutes');
    expect(partner.exercises.map((e) => e.name)).toEqual(['Hip thrust', 'Push-up']);
    expect(t.sets).toHaveLength(3);
    const own = startPlanDay(plan, day, indexById([thrust, pushUp]), { workouts: herWorkouts, settings: herSettings }).entries[0];
    expect(t.sets[0].weight).toBeNull(); // grey until ticked
    expect(t.sets.map((s) => s.target)).toEqual(own.sets.map((s) => s.target));
    expect(t.suggestion).toEqual(own.suggestion);
    expect(t.sets[0].target).toMatchObject({ weight: 45, reps: 11 }); // one more rep
    expect(p.extra).toBe(true);
    expect(partner.settings.body).toBe('female');
  });

  it('brings enough history for "last time" and for the trophies', () => {
    const partner = partnerFromPass(pass());
    const [t, p] = partner.workout.entries;
    const last = lastSession(partner.history, t.exerciseId, partner.workout.startedAt)!;
    expect(last.sets.map((s) => [s.weight, s.reps, s.rpe])).toEqual([[45, 10, null], [45, 10, 8]]);
    // 12 push-ups was her record, so 12 again is no trophy, 13 is.
    const earlier = setsBefore(partner.history, p.exerciseId, partner.workout.startedAt);
    expect(recordSetIds([set(null, 12)], earlier, 'reps').size).toBe(0);
    expect(recordSetIds([set(null, 13)], earlier, 'reps').size).toBe(1);
    // and 50 kg was her heaviest hip thrust
    expect(recordSetIds([set(50, 5)], setsBefore(partner.history, t.exerciseId, partner.workout.startedAt), 'weight').size).toBe(0);
  });

  it('fits in one QR code', async () => {
    expect((await pack(pass())).length).toBeLessThan(700);
  });

  it('without a code, a partner starts empty and can use your exercises', () => {
    const partner = newPartner('Tom');
    expect(partner.workout.entries).toEqual([]);
    const yours = [createExercise('Hip thrust'), createExercise('Bench press')];
    const her = partnerFromPass(pass());
    expect(partnerLibrary(partner, yours).map((e) => e.name)).toEqual(['Hip thrust', 'Bench press']);
    expect(partnerLibrary(her, yours).map((e) => e.name)).toEqual(['Hip thrust', 'Push-up', 'Bench press']); // hers first, no doubles
  });
});

describe('Joining your workout without a code', () => {
  it('gets your exercises and as many sets, empty, and none of your plan', () => {
    const yours = aWorkout({ id: 'w', name: 'Glutes', planId: 'p', dayId: 'd', startedAt: '2026-10-20T17:00:00Z', entries: [
      { id: 'a', exerciseId: thrust.id, sets: [set(60, 8), set(60, 8), set(60, 8)] },
      { id: 'b', exerciseId: pushUp.id, sets: [set(null, 12)], extra: true },
    ] });
    const tom = joinYourWorkout('Tom', yours);
    expect(tom.name).toBe('Tom');
    expect(tom.workout.name).toBe('Glutes');
    expect(tom.workout.planId).toBeUndefined();
    expect(tom.workout.entries.map((e) => [e.exerciseId, e.sets.length, e.extra ?? false])).toEqual([[thrust.id, 3, false], [pushUp.id, 1, true]]);
    expect(tom.workout.entries[0].sets.every((s) => s.weight == null && !s.done)).toBe(true);
  });
});

describe('After: handing the workout over', () => {
  const yourBench = createExercise('Bench press');
  function doneWorkout() {
    const partner = partnerFromPass(pass(), '2026-10-20T17:05:00Z');
    const [t, p] = partner.workout.entries;
    partner.workout.entries = [
      { ...t, sets: [tickSet(t.sets[0]), tickSet({ ...t.sets[1], reps: 9, rpe: 9 }), t.sets[2]] }, // last set not done
      p, // skipped
      { id: 'x', exerciseId: yourBench.id, sets: [tickSet({ ...t.sets[0], weight: 30, reps: 8 })] }, // from your list
    ];
    return handOver(partner, indexById([yourBench]), '2026-10-20T18:00:00Z')!;
  }

  it('sends only what she ticked, and exercises by name', () => {
    const data = doneWorkout();
    expect(data.to).toBe('Anna');
    expect(data.exercises.map((e) => e.name)).toEqual(['Hip thrust', 'Bench press']);
    expect(data.workout.entries.map((e) => e.sets)).toEqual([[[45, 11], [45, 9, null, 9]], [[30, 8]]]);
  });

  it('nothing ticked, nothing to hand over', () => {
    expect(handOver(partnerFromPass(pass()), new Map())).toBeNull();
  });

  it('finishing with a partner: yours to save, hers to hand over, at the same time', () => {
    const partner = partnerFromPass(pass(), '2026-10-20T17:05:00Z');
    const [t] = partner.workout.entries;
    partner.workout.entries = [{ ...t, sets: [tickSet(t.sets[0])] }];
    const yours = aWorkout({
      id: 'w', startedAt: '2026-10-20T17:00:00Z', partners: [partner],
      entries: [{ id: 'e', exerciseId: yourBench.id, sets: [tickSet({ ...t.sets[0], weight: 60, reps: 5 }), { ...t.sets[0], done: false }] }],
    });
    const { mine, waiting, skipped } = closeWorkout(yours, indexById([yourBench]), '2026-10-20T18:00:00Z');
    expect(mine!.finishedAt).toBe('2026-10-20T18:00:00Z');
    expect(mine!.partners).toBeUndefined();
    expect(waiting).toHaveLength(1);
    expect(waiting[0]).toMatchObject({ workoutId: 'w', data: { to: 'Anna', workout: { finishedAt: '2026-10-20T18:00:00Z' } } });
    expect(skipped).toBe(1);
  });

  it('on her phone it becomes her workout: her exercises, her plan day, new ones created', async () => {
    const data = (await unpack(await pack(doneWorkout()))) as HandOver;
    const { workout, created } = importHandOver(data, [{ ...thrust, name: 'hip thrust' }, pushUp], herWorkouts, [plan]);
    expect(created.map((e) => e.name)).toEqual(['Bench press']);
    expect(workout.entries[0].exerciseId).toBe(thrust.id);
    expect(workout.entries[1].exerciseId).toBe(created[0].id);
    expect(workout.entries[0].sets.map((s) => [s.weight, s.reps, s.rpe, s.done])).toEqual([[45, 11, null, true], [45, 9, 9, true]]);
    expect([workout.planId, workout.dayId, workout.name]).toEqual([plan.id, day.id, 'Glutes']);
    expect(finishedWorkouts([workout])).toHaveLength(1);
  });

  it("forgets the plan day if she deleted that plan, and refuses the same workout twice", () => {
    const data = doneWorkout();
    const { workout } = importHandOver(data, [thrust], herWorkouts, []);
    expect(workout.planId).toBeUndefined();
    expect(() => importHandOver(data, [thrust], [...herWorkouts, workout], [])).toThrow('already');
  });
});

describe('Codes', () => {
  it('survive the trip', async () => {
    expect(await unpack(await pack({ kind: 'test', n: [1, 2.5, null] }))).toEqual({ kind: 'test', n: [1, 2.5, null] });
  });

  it("say so when a code isn't ours", async () => {
    await expect(unpack(new TextEncoder().encode('https://example.com'))).rejects.toThrow("isn't from the Workout app");
  });

  it('sets are short lists', () => {
    expect(setToWire({ weight: 60, reps: 8, time: null, rpe: null })).toEqual([60, 8]);
    expect(setToWire({ weight: null, reps: null, time: 45, rpe: 8 })).toEqual([null, null, 45, 8]);
  });
});

describe('taking turns', () => {
  const names: Record<string, string> = { b: 'Bench press', s: 'Squat', hb: 'bench press' };
  const nameOf = (id: string) => names[id];
  const set = (done: boolean, id: number) => aSet({ id: String(id), done });
  const me = (sets: WorkoutSet[]) => ({ id: 'me', nameOf, entries: [anEntry({ exerciseId: 'b', sets })] });
  const her = (sets: WorkoutSet[], id = 'diana') => ({ id, nameOf, entries: [anEntry({ exerciseId: 'hb', sets })] });

  it('notices a newly ticked set, not an untick', () => {
    const before = [anEntry({ exerciseId: 'b', sets: [set(false, 1)] })];
    expect(newlyTickedAt(before, [anEntry({ exerciseId: 'a', sets: [] }), anEntry({ exerciseId: 'b', sets: [set(true, 1)] })])).toBe(1);
    expect(newlyTickedAt([anEntry({ exerciseId: 'b', sets: [set(true, 1)] })], before)).toBe(-1);
  });

  it('passes to the next person with sets left of the same exercise (by name)', () => {
    const people = [me([set(true, 1), set(false, 2)]), her([set(false, 3)])];
    expect(nextTurn(people, 'me', 'Bench press', 'now')).toEqual({ person: 'diana', exercise: 'bench press', label: 'Bench press', at: 'now' });
    expect(nextTurn(people, 'diana', 'bench press')!.person).toBe('me');
  });

  it('goes round three people and skips anyone done with it', () => {
    const people = [me([set(false, 1)]), her([set(true, 2)], 'anna'), her([set(false, 3)], 'tom')];
    expect(nextTurn(people, 'me', 'Bench press')!.person).toBe('tom');
    expect(nextTurn(people, 'tom', 'Bench press')!.person).toBe('me');
  });

  it('nobody else has it: no turn', () => {
    expect(nextTurn([me([set(false, 1)]), her([set(true, 2)])], 'me', 'Bench press')).toBe(null);
    expect(nextTurn([me([set(false, 1)])], 'me', 'Squat')).toBe(null);
  });

  it('changeFor: a ticked set in the shared workout passes the turn; without turns nothing extra', () => {
    const diana = aPartner({ id: 'diana', turns: true, workout: aWorkout({ entries: [anEntry({ exerciseId: 'hb', sets: [set(false, 3)] })] }) });
    const workout = aWorkout({ entries: [anEntry({ exerciseId: 'b', sets: [set(false, 1)] })], partners: [diana] });
    const name = (_: string, id: string) => names[id];
    const mine = { ...workout, entries: [anEntry({ exerciseId: 'b', sets: [set(true, 1)] })] };
    expect(changeFor(workout, 'me', mine, name, 'now').turn).toEqual({ person: 'diana', exercise: 'bench press', label: 'Bench press', at: 'now' });
    const hers = aWorkout({ entries: [anEntry({ exerciseId: 'hb', sets: [set(true, 3)] })] });
    expect(changeFor(workout, 'diana', hers, name, 'now').turn!.person).toBe('me');
    const next = changeFor({ ...workout, entries: mine.entries }, 'diana', hers, name, 'now');
    expect(next.partners![0].workout).toBe(hers);
    expect(next.turn).toBeNull(); // you have no bench press sets left
    const alone = { ...workout, partners: [{ ...diana, turns: false }] };
    expect(changeFor(alone, 'me', { ...mine, partners: alone.partners }, name, 'now').turn).toBeUndefined();
  });
});
