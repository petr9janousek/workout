// Tests for the coach (coach.ts) and its hooks in the suggestions (progression.ts).
// Each test describes a situation and what the coach should recommend.

import { describe, it, expect } from 'vitest';
import { coachReport, putOff, testResults } from './coach.ts';
import { planEntry, repRangeFor, setLevel, summarize, testPlanned } from './progression.ts';
import { DEFAULT_SETTINGS } from './settings.ts';
import { asTarget } from './sets.ts';
import type { Entry, Exercise, Plan, Settings, Workout, WorkoutSet } from './types.ts';
import { aSet } from './testing.ts';

const NOW = Date.parse('2026-12-01T12:00:00Z');
const daysAgo = (n: number) => new Date(NOW - n * 864e5).toISOString();
const ex = (id: string, name: string, more: Partial<Exercise> = {}): Exercise => ({ id, name, type: 'weight', ...more });
const EXERCISES = [
  ex('bench', 'Bench press'),
  ex('row', 'Barbell row'),
  ex('squat', 'Squat'),
  ex('rdl', 'Romanian deadlift'),
  ex('curl', 'Leg curl'),
  ex('raise', 'Lateral raise'),
  ex('press', 'Overhead press'),
  ex('thrust', 'Hip thrust'),
  ex('legpress', 'Leg press'),
];
const byId = (list = EXERCISES) => new Map(list.map((e) => [e.id, e]));
const item = (exerciseId: string, sets: number) => ({ exerciseId, sets });
type Day = [string, { exerciseId: string; sets: number }[]];
const plan = (days: Day[], templateId: string | null = null): Plan => ({ id: 'p', name: 'My plan', templateId, days: days.map(([name, items], i) => ({ id: `d${i}`, name, items })) });
const settings = (more: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, activePlanId: 'p', ...more });
const workout = (date: string, entries: [string, WorkoutSet[]][]): Workout => ({ id: `w${date}`, startedAt: date, finishedAt: date, notes: '', entries: entries.map(([exerciseId, sets]): Entry => ({ id: `e${exerciseId}`, exerciseId, sets })) });
const done = (weight: number | null, reps: number | null, rpe: number | null = null, more: Partial<WorkoutSet> = {}): WorkoutSet => ({ id: Math.random().toString(36), weight, reps, time: null, rpe, done: true, doneAt: null, ...more });
const report = (p: Plan | null, workouts: Workout[] = [], s = settings(), exercises = EXERCISES) =>
  coachReport({ workouts, plans: p ? [p] : [], exercises, exercisesById: byId(exercises), settings: s, now: NOW });

// A balanced plan: every main muscle gets about 9–10 sets a week.
const balanced = () =>
  plan([
    ['Upper', [item('bench', 4), item('row', 4), item('press', 3), item('raise', 3)]],
    ['Lower', [item('squat', 4), item('legpress', 4), item('rdl', 4), item('curl', 3), item('thrust', 3)]],
    ['Upper 2', [item('bench', 4), item('row', 4), item('press', 3), item('raise', 3)]],
  ]);

describe('Coach: sets a week per main muscle in your plan', () => {
  it('a balanced plan gets no volume tips', () => {
    expect(report(balanced()).tips.filter((t) => t.kind === 'volume')).toEqual([]);
  });

  it('too few for a muscle: a set more on up to 2 of its exercises', () => {
    const p = plan([
      ['Upper', [item('bench', 4), item('row', 4), item('press', 4)]],
      ['Lower', [item('squat', 4), item('rdl', 2), item('curl', 2), item('thrust', 4)]],
    ]);
    const tip = report(p).tips.find((t) => t.id === 'volume:hamstrings:low')!;
    expect(tip.text).toMatch(/gives hamstrings 6 sets a week/); // 2 + 2, and half of 4 hip thrust sets
    expect(tip.text).toMatch(/Add a set of Romanian deadlift \(Lower\) and a set of Leg curl \(Lower\)/);
    const lower = tip.apply.change.plan!.days[1].items;
    expect(lower.map((i) => i.sets)).toEqual([4, 3, 3, 4]);
  });

  it('none of its exercises in the plan: adds one to the day with the fewest sets', () => {
    const p = plan([
      ['Upper', [item('bench', 3), item('row', 3), item('press', 3), item('raise', 3)]],
      ['Legs', [item('squat', 3)]],
      ['Upper 2', [item('bench', 3), item('row', 3), item('press', 3), item('raise', 3)]],
    ]);
    const tip = report(p).tips.find((t) => t.id === 'volume:hamstrings:low')!;
    expect(tip.text).toMatch(/Add Leg curl, 3 sets, to Legs/);
    expect(tip.apply.change.plan!.days[1].items.map((i) => i.exerciseId)).toEqual(['squat', 'curl']);
  });

  it('far too many: a set less on the exercise with the most', () => {
    const p = plan([
      ['A', [item('bench', 5), item('row', 4), item('squat', 4), item('rdl', 4)]],
      ['B', [item('bench', 5), item('row', 4), item('squat', 4), item('rdl', 4)]],
      ['C', [item('bench', 5), item('row', 4), item('squat', 4), item('rdl', 4)]],
      ['D', [item('bench', 5), item('row', 4), item('squat', 4), item('rdl', 4)]],
      ['E', [item('bench', 5), item('row', 4), item('squat', 4), item('rdl', 4)]],
    ]);
    const tip = report(p).tips.find((t) => t.id === 'volume:chest:high')!;
    expect(tip.text).toMatch(/Drop a set of Bench press \(A\)/);
    expect(tip.apply.change.plan!.days[0].items[0].sets).toBe(4);
  });

  it("a ready-made plan's own targets count: a plan that trains legs lightly on purpose is left alone", () => {
    // V-taper: legs on purpose with fewer sets
    const p = plan([['Upper', [item('bench', 4), item('row', 4), item('press', 4), item('raise', 4)]], ['Legs', [item('squat', 2), item('rdl', 2)]]], 'v-taper-3');
    expect(report(p).tips.some((t) => t.id.startsWith('volume:quads'))).toBe(false);
  });

  it('"Not now" hides a tip for 4 weeks', () => {
    const p = plan([['Upper', [item('bench', 4), item('row', 4), item('press', 4)]], ['Lower', [item('squat', 4), item('rdl', 2), item('curl', 2), item('thrust', 4)]]]);
    const change = putOff(settings(), 'volume:hamstrings:low', NOW);
    const dismissed = change.setting!.value as Settings['coachDismissed'];
    const s = settings({ coachDismissed: dismissed });
    expect(report(p, [], s).tips.some((t) => t.id === 'volume:hamstrings:low')).toBe(false);
    expect(Date.parse(dismissed[0].until) - NOW).toBe(28 * 864e5);
  });
});

describe('Coach: an exercise that stopped improving', () => {
  const flat = (days: number) => workout(daysAgo(days), [['bench', [done(60, 10, 8), done(60, 10, 8), done(60, 10, 8)]]]);

  it('4 sessions over 3+ weeks without a better level: 4 weeks at another rep range', () => {
    const tip = report(balanced(), [flat(1), flat(8), flat(15), flat(22)]).tips.find((t) => t.kind === 'stuck')!;
    expect(tip.title).toBe('Bench press: 5–8 reps for 4 weeks');
    expect(tip.text).toMatch(/then back to 8–12 by itself/);
    expect(tip.apply.change.exercise).toEqual({ id: 'bench', changes: { repRange: 'heavy', repRangeUntil: new Date(NOW + 28 * 864e5).toISOString() } });
  });

  it('getting better, or not long enough yet: no tip', () => {
    const better = (days: number, reps: number) => workout(daysAgo(days), [['bench', [done(60, reps, 8), done(60, reps, 8)]]]);
    expect(report(balanced(), [better(1, 12), better(8, 11), better(15, 10), better(22, 10)]).tips.some((t) => t.kind === 'stuck')).toBe(false);
    expect(report(balanced(), [flat(1), flat(3), flat(5), flat(7)]).tips.some((t) => t.kind === 'stuck')).toBe(false); // only a week
  });

  it("while the coach's range runs, the suggestions use it, and it shows as planned with Stop", () => {
    const bench = ex('bench', 'Bench press', { repRange: 'heavy', repRangeUntil: new Date(NOW + 7 * 864e5).toISOString() });
    expect(repRangeFor(bench, { repRange: 'standard' }, NOW)).toEqual([5, 8]);
    expect(repRangeFor(bench, { repRange: 'standard' }, NOW + 8 * 864e5)).toEqual([8, 12]); // over: back by itself
    expect(repRangeFor(bench, { repRange: 'standard', coach: false }, NOW)).toEqual([8, 12]); // the coach hidden: off
    const r = report(balanced(), [flat(1), flat(8), flat(15), flat(22)], settings(), EXERCISES.map((e) => (e.id === 'bench' ? bench : e)));
    expect(r.tips.some((t) => t.kind === 'stuck')).toBe(false);
    expect(r.planned[0].text).toMatch(/^Bench press: 5–8 reps until/);
    expect(r.planned[0].undo.change.exercise!.changes).toEqual({ repRange: null, repRangeUntil: null });
  });
});

describe('Coach: tests (a rep-out set, once)', () => {
  const squats = [3, 10, 17].map((d) => workout(daysAgo(d), [['squat', [done(80, 10, 8), done(80, 10, 8), done(80, 10, 8)]]]));

  it('a main lift done 3+ times with no test in 8 weeks: a test on its next workout', () => {
    const tip = report(balanced(), squats).tips.find((t) => t.kind === 'test')!;
    expect(tip.title).toBe('A test for Squat');
    expect(tip.apply.change.setting).toEqual({ key: 'coachTests', value: [{ exerciseId: 'squat', at: new Date(NOW).toISOString() }] });
  });

  it('the next workout gets it as the last set, reps left open; once done, it is over', () => {
    const s = settings({ coachTests: [{ exerciseId: 'squat', at: daysAgo(1) }] });
    const squat = EXERCISES.find((e) => e.id === 'squat')!;
    const entry = planEntry(squat, { workouts: squats, settings: s, startedAt: new Date(NOW).toISOString() });
    expect(entry.sets.map((x) => Boolean(x.test))).toEqual([false, false, true]);
    expect(entry.sets[2].target!.reps).toBeNull();
    expect(entry.sets[2].target!.weight).toBe(80);
    expect(testPlanned(s, squats, 'squat')).toBe(true);
    const tested = workout(new Date(NOW).toISOString(), [['squat', [done(80, 11, 8), done(80, 11, 8), done(80, 14, null, { test: true })]]]);
    expect(testPlanned(s, [tested, ...squats], 'squat')).toBe(false);
    expect(testPlanned({ ...s, coach: false }, squats, 'squat')).toBe(false); // the coach hidden: no tests
  });

  it('one test waits at a time; a test in the last 8 weeks means none', () => {
    expect(report(balanced(), squats, settings({ coachTests: [{ exerciseId: 'squat', at: daysAgo(1) }] })).tips.some((t) => t.kind === 'test')).toBe(false);
    const tested = workout(daysAgo(2), [['squat', [done(80, 10, 8), done(80, 13, null, { test: true })]]]);
    expect(report(balanced(), [tested, ...squats]).tips.some((t) => t.kind === 'test')).toBe(false);
  });

  it('the result: your level from the test set, and how your RPE compared', () => {
    const tested = workout(daysAgo(2), [['squat', [done(80, 10, 8), done(80, 10, 8), done(80, 15, null, { test: true })]]]);
    const [r] = testResults([tested], byId());
    expect(r).toMatchObject({ name: 'Squat', set: { weight: 80, reps: 15 }, gap: 3 }); // RPE 8 at 10 reps said 12 were possible
    expect(r.level).toBeCloseTo(80 * (1 + 15 / 30));
  });

  it('tests showing more reps left than RPE said: count it in, then it reads your RPE that much easier', () => {
    const tested = workout(daysAgo(2), [['squat', [done(80, 10, 8), done(80, 10, 8), done(80, 15, null, { test: true })]]]);
    const tip = report(balanced(), [tested]).tips.find((t) => t.kind === 'rpe')!;
    expect(tip.title).toBe('Your RPE: you have more left than you think');
    expect(tip.apply.change.setting).toEqual({ key: 'rpeOffset', value: 3 });
    expect(setLevel({ weight: 80, reps: 10, rpe: 8 }, 3)).toBeCloseTo(80 * (1 + 15 / 30));
    expect(report(balanced(), [tested], settings({ rpeOffset: 3 })).tips.some((t) => t.kind === 'rpe')).toBe(false);
  });
});

describe('Tests for bodyweight exercises and holds', () => {
  const pullup = ex('pullup', 'Pull-up', { type: 'reps' });
  const plank = ex('plank', 'Plank', { type: 'time' });
  const list = [...EXERCISES, pullup, plank];
  const p = plan([['Upper', [item('pullup', 3), item('plank', 3)]]]);
  const reps = (days: number, n: number) => workout(daysAgo(days), [['pullup', [done(0, n), done(0, n), done(0, n)]]]);
  const hold = (days: number, t: number, more: Partial<WorkoutSet> = {}) => done(null, null, null, { time: t, ...more });

  it('a bodyweight exercise or a hold in the plan can get a test too', () => {
    const r = report(p, [reps(2, 8), reps(9, 8), reps(16, 7)], settings(), list);
    const tip = r.tips.find((t) => t.kind === 'test')!;
    expect(tip.title).toBe('A test for Pull-up');
    expect(tip.text).toMatch(/as many reps as you can/);
    const holds = [2, 9, 16].map((d) => workout(daysAgo(d), [['plank', [hold(0, 40), hold(0, 40)]]]));
    expect(report(p, holds, settings(), list).tips.find((t) => t.kind === 'test')!.text).toMatch(/hold as long as you can/);
  });

  it("a hold's test leaves its time open, and the next plan doesn't start from the max", () => {
    const holds = [workout(daysAgo(2), [['plank', [hold(0, 40), hold(0, 40), hold(0, 95, { test: true })]]])];
    const s = settings({ coachTests: [{ exerciseId: 'plank', at: daysAgo(30) }] });
    const tested = planEntry(plank, { workouts: [], settings: s, startedAt: daysAgo(1) });
    expect(tested.sets).toHaveLength(3); // first time: nothing to plan from, so no test either
    const next = planEntry(plank, { workouts: holds, settings: settings(), startedAt: new Date(NOW).toISOString() });
    expect(next.sets.map((x) => x.target!.time)).toEqual([45, 45, 45]); // 40 s + 5, not 95 + 5
    const [r] = testResults(holds, byId(list));
    expect(r).toMatchObject({ name: 'Plank', type: 'time', level: 95 });
  });

  it('a planned test on a hold: the last set has no time to aim for ("max")', () => {
    const holds = [workout(daysAgo(40), [['plank', [hold(0, 40), hold(0, 40)]]])];
    const s = settings({ coachTests: [{ exerciseId: 'plank', at: daysAgo(30) }] });
    const entry = planEntry(plank, { workouts: holds, settings: s, startedAt: new Date(NOW).toISOString() });
    expect(entry.sets.at(-1)).toMatchObject({ test: true, target: { time: null } });
    expect(entry.sets[0].target!.time).toBe(45);
  });
});

describe('The test set in the suggestions', () => {
  it('counts for your level, but the next sets are planned from the normal sets', () => {
    const sets = [done(80, 10, 8), done(80, 10, 8), done(80, 15, null, { test: true })];
    const s = summarize(sets);
    expect(s.reps).toBe(10);
    expect(s.level).toBeGreaterThan(summarize(sets.slice(0, 2)).level!);
  });

  it('keeps its reps open when the plan is rewritten ("Same as last time")', () => {
    expect(asTarget(aSet({ weight: 80, reps: 15, test: true })).target).toMatchObject({ weight: 80, reps: null });
    expect(asTarget(aSet({ weight: 80, reps: 15 })).target).toMatchObject({ weight: 80, reps: 15 });
  });
});

describe('Coach: going well', () => {
  it('lists the most improved exercises (3%+), and leaves out "still finding the weight" (40%+)', () => {
    const w = (d: number, weight: number) => workout(daysAgo(d), [['bench', [done(weight, 10, 8), done(weight, 10, 8)]], ['raise', [done(weight / 10, 10, 8)]]]);
    const r = report(balanced(), [w(1, 66), w(8, 64), w(15, 61), w(22, 60)]);
    expect(r.goingWell[0].name).toBe('Bench press');
    expect(r.goingWell[0].change).toBeCloseTo(65 / 60.5 - 1);
    const jump = [w(1, 60), w(8, 60), w(15, 30), w(22, 30)];
    expect(report(balanced(), jump).goingWell).toEqual([]);
  });
});
