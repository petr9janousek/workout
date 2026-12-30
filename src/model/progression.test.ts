// Tests for the "what to try next time" suggestions (progression.js).
// Each test describes a situation in the gym and what the app should suggest.
// Run all tests with: npm test

import { describe, it, expect } from 'vitest';
import { suggestNext as suggest, summarize, setLevel, repRangeFor, planEntry, planWorkout } from './progression.ts';
import type { Exercise, ProgressionMode, Session, Settings, Workout, WorkoutSet } from './types.ts';
import { aSet, aWorkout, settingsWith } from './testing.ts';

// Every situation here has history, so there's always a suggestion.
const suggestNext = (...args: Parameters<typeof suggest>) => suggest(...args)!;

// A session of sets, e.g. session(60, [8, 8, 7]) or with RPE: session(60, [8, 8, 8], [7, 8, 8]).
// Mixed weights: session([24, 32, 32], [20, 10, 10]).
let day = 0;
const session = (weight: number | number[] | null, reps: number[], rpe: number[] = [], date = `2026-10-${String(++day % 28 + 1).padStart(2, '0')}T10:00:00Z`): Session => ({
  date,
  sets: reps.map((r, i) => ({ id: `s${i}`, weight: Array.isArray(weight) ? weight[i] : weight, reps: r, time: null, rpe: rpe[i] ?? null, done: true, doneAt: null })),
});
// Sessions are given oldest first here (easier to read), two days apart, and
// reversed to newest first.
const history = (...sessions: Session[]) => sessions.map((s, i) => ({ ...s, date: new Date(Date.UTC(2026, 9, 1 + 2 * i)).toISOString() })).reverse();
const weights = (s: { sets: { weight: number | null }[] }) => s.sets.map((x) => x.weight);
const reps = (s: { sets: { reps: number | null }[] }) => s.sets.map((x) => x.reps);
const settings = (progression: ProgressionMode = 'double', more: Partial<Settings> = {}): Settings => settingsWith({ weightStep: 2.5, progression, ...more });

const bench = { name: 'Bench press', type: 'weight' } as const; // a big lift: 8–12 reps
const raise = { name: 'Lateral raise', type: 'weight' } as const; // the rest: 10–15 reps

// Train exactly as suggested for n sessions; returns what was suggested each time.
function follow(first: Session, n: number, exercise: Partial<Exercise> & { name: string } = bench, mode: ProgressionMode = 'double') {
  const done = [first];
  const suggestions: ReturnType<typeof suggestNext>[] = [];
  for (let i = 0; i < n; i++) {
    const s = suggestNext(history(...done), exercise, settings(mode));
    suggestions.push(s);
    done.push({ date: '', sets: s.sets.map((x) => ({ ...x, done: true }) as WorkoutSet) });
  }
  return suggestions;
}

describe('Reading a session', () => {
  it('your weight is the one of most sets, so a lighter or heavier odd set does not steer it', () => {
    expect(summarize(session([24, 32, 32], [20, 10, 10]).sets)).toMatchObject({ weight: 32, reps: 10 });
    expect(summarize(session([20, 18, 18], [10, 10, 10]).sets).weight).toBe(18);
    expect(summarize(session([50, 55, 60], [16, 16, 16]).sets).weight).toBe(60); // a tie: the heavier
  });

  it('your level: weight × reps plus the reps left (RPE 8 = 2 left), with 2 left assumed without RPE', () => {
    expect(setLevel({ weight: 60, reps: 10, rpe: 8 })).toBeCloseTo(60 * (1 + 12 / 30));
    expect(setLevel({ weight: 60, reps: 10, rpe: null })).toBeCloseTo(60 * (1 + 12 / 30));
    expect(setLevel({ weight: 60, reps: 10, rpe: 10 })).toBeCloseTo(60 * (1 + 10 / 30));
    expect(setLevel({ weight: 10, reps: 40, rpe: 6 })).toBeCloseTo(10 * (1 + 25 / 30)); // counts at most 25
  });

  it('rep ranges: 8–12 for big lifts and 10–15 for the rest, or heavier and lighter ones from Settings', () => {
    expect(repRangeFor(bench, {})).toEqual([8, 12]);
    expect(repRangeFor(raise, {})).toEqual([10, 15]);
    expect(repRangeFor(bench, { repRange: 'heavy' })).toEqual([5, 8]);
    expect(repRangeFor(raise, { repRange: 'light' })).toEqual([15, 20]);
  });
});

describe('Reps, then weight (default)', () => {
  it('adds a rep each session, confirms the top of the range once, then goes heavier', () => {
    const s = follow(session(60, [10, 10, 10]), 4);
    expect(s.map((x) => x.kind)).toEqual(['reps', 'reps', 'confirm', 'up']);
    expect(reps(s[1])).toEqual([12, 12, 12]);
    expect(s[3].title).toBe('Heavier: 62.5 kg (+2.5) × 10');
  });

  it('says what to do today, with the numbers', () => {
    const s = suggestNext(history(session(60, [8, 8, 8])), bench, settings());
    expect(s.title).toBe('One more rep: 60 kg × 9, 9, 9');
    expect(s.text).toMatch(/aim 8–12/);
  });

  it('plans the sets at your weight (an overshot first set does not count), one more rep each', () => {
    const s = suggestNext(history(session([20, 18, 18], [10, 10, 10], [9, 8, 7])), raise, settings());
    expect(s.title).toBe('One more rep: 18 kg × 11, 11, 11');
  });

  it('a set at your limit (RPE 9.5+) stays; a set far below the best catches up a little', () => {
    expect(reps(suggestNext(history(session(55, [10, 10, 8], [8, 8, 10])), bench, settings()))).toEqual([11, 11, 8]);
    expect(reps(suggestNext(history(session(55, [12, 8, 8])), raise, settings()))).toEqual([13, 10, 10]);
  });

  it('a lighter warm-up set is left out: the sets are planned at your weight', () => {
    const s = suggestNext(history(session([24, 32, 32], [20, 10, 10], [8, 8, 8])), bench, settings());
    expect(s.title).toBe('One more rep: 32 kg × 11, 11, 11');
  });

  it('with RPE showing reps to spare, more than one rep', () => {
    const s = suggestNext(history(session(60, [8, 8, 8], [6, 6, 6])), bench, settings());
    expect(s.title).toBe('2 more reps: 60 kg × 10, 10, 10');
    expect(s.text).toMatch(/felt easy \(RPE 6\)/);
  });

  it('at the top of the range with RPE: heavier straight away, with the reps your level allows there', () => {
    const s = suggestNext(history(session(60, [12, 12, 12], [8, 8, 8])), bench, settings());
    expect(s.kind).toBe('up');
    expect(weights(s)).toEqual([65, 65, 65]); // 2 steps: 60 × 12 with 2 left ≈ 65 × 9 with 2 left
    expect(reps(s)).toEqual([9, 9, 9]);
    expect(s.text).toMatch(/top of 8–12/);
  });

  it('easy sets (RPE 6) go heavier before the top of the range', () => {
    expect(suggestNext(history(session(60, [10, 10, 10], [6, 6, 6])), bench, settings()).kind).toBe('up');
  });

  it('a weight step too big for now (light dumbbells): a rep more first, up to 3 past the range', () => {
    const auto = settingsWith({ weightStep: 'auto' });
    const s = suggestNext(history(session(4, [15, 15, 15], [8, 8, 8])), raise, auto);
    expect(s.title).toBe('One more rep: 4 kg × 16, 16, 16');
    expect(s.text).toMatch(/5 kg would be a big jump/);
    const later = suggestNext(history(session(4, [18, 18, 18], [8, 8, 8])), raise, auto);
    expect(weights(later)).toEqual([5, 5, 5]);
  });

  it('with RPE, jumps up to 3 steps, but at most 10%', () => {
    const ready = (w: number) => history(session(w, [12, 12, 12], [8, 8, 8]));
    expect(weights(suggestNext(ready(30), bench, { weightStep: 'auto' }))[0]).toBe(32.5);
    expect(weights(suggestNext(ready(100), bench, { weightStep: 'auto' }))[0]).toBe(110);
    expect(weights(suggestNext(history(session(20, [10, 10]), session(20, [25, 22], [8, 8])), raise, settings()))[0]).toBe(22.5);
  });
});

describe('Weight only', () => {
  it('keeps the reps and adds weight once every set gets them two sessions in a row', () => {
    const s = follow(session(60, [8, 8, 8]), 4, bench, 'linear');
    expect(s.map((x) => x.kind)).toEqual(['confirm', 'up', 'confirm', 'up']);
    expect(weights(s[3])).toEqual([65, 65, 65]);
    expect(reps(s[3])).toEqual([8, 8, 8]);
  });

  it('with RPE logged, heavier straight away', () => {
    const s = suggestNext(history(session(60, [5, 5, 5], [8, 8, 8])), bench, settings('linear'));
    expect(s.title).toBe('Heavier: 62.5 kg (+2.5) × 5');
  });

  it('stays at the weight when a set fell short', () => {
    const s = suggestNext(history(session(60, [8, 8, 6])), bench, settings('linear'));
    expect(s.kind).toBe('hold');
    expect(reps(s)).toEqual([8, 8, 8]);
  });
});

describe('Safety rules (both styles)', () => {
  it('most sets at RPE 9.5+: the same again', () => {
    for (const mode of ['double', 'linear'] as const) {
      const s = suggestNext(history(session(60, [8, 8, 8], [9, 10, 10])), bench, settings(mode));
      expect(s.kind).toBe('hold');
      expect(s.title).toBe('Same as last time: 60 kg × 8, 8, 8 (RPE 10)'.replace(' (RPE 10)', ''));
    }
  });

  it('one set at RPE 10 (the last one) does not stop progress', () => {
    expect(suggestNext(history(session(60, [10, 10, 10], [8, 8, 10])), bench, settings()).kind).toBe('reps');
  });

  it('fewer reps than the time before at the same weight: the same again', () => {
    const s = suggestNext(history(session(60, [10, 10, 10], [8, 8, 8]), session(60, [10, 9, 9], [8, 8, 9])), bench, settings());
    expect(s.kind).toBe('hold');
  });

  it('a clearly weaker session soon after: an off day, so the session before again', () => {
    const s = suggestNext(history(session(6, [11, 11, 11], [7, 8, 9]), session([6, 5, 5], [10, 10, 10], [10, 10, 10])), raise, settings());
    expect(s.title).toBe('Like the time before: 6 kg × 11, 11, 11');
  });

  it('after a break of weeks, a dip is normal and not an off day', () => {
    const before = session(6, [11, 11, 11], [7, 8, 9], '2026-10-01T10:00:00Z');
    const after = session([6, 5, 5], [10, 10, 10], [10, 10, 10], '2026-11-01T10:00:00Z');
    expect(suggestNext([after, before], raise, settings()).title).not.toMatch(/Like the time before/);
  });

  it('two weaker sessions in a row: a step lighter, with the reps your level allows', () => {
    const s = suggestNext(history(session(60, [10, 10, 10], [8, 8, 8]), session(60, [9, 9, 9], [9, 9, 9]), session(60, [8, 8, 8], [9.5, 9, 9])), bench, settings());
    expect(s.kind).toBe('down');
    expect(weights(s)).toEqual([57.5, 57.5, 57.5]);
    expect(s.title).toMatch(/^A bit lighter: 57.5 kg \(−2.5\) × \d+, then build back up$/);
  });

  it('no progress over 4 sessions at one weight: a step lighter', () => {
    const stuck = () => session(60, [9, 9, 7]);
    const s = suggestNext(history(session(60, [8, 8, 7]), stuck(), stuck(), stuck(), stuck()), bench, settings());
    expect(s.kind).toBe('down');
    expect(weights(s)).toEqual([57.5, 57.5, 57.5]);
  });
});

describe('Other exercise types', () => {
  it('assisted: less assistance counts as heavier, and the title says so', () => {
    const pullUp = { name: 'Assisted pull-up', type: 'assisted' } as const;
    const s = suggestNext(history(session(-30, [12, 12, 12]), session(-30, [12, 12, 12])), pullUp, settings());
    expect(weights(s)).toEqual([-27.5, -27.5, -27.5]);
    expect(s.title).toMatch(/less assistance/);
  });

  it('bodyweight reps: one more rep per set', () => {
    const s = suggestNext(history(session(null, [10, 8])), { name: 'Push-up', type: 'reps' }, settings());
    expect(reps(s)).toEqual([11, 9]);
  });

  it('timed holds: 5 s longer, or 10 s once holds reach a minute', () => {
    const hold = (sec: number): Session => ({ date: '', sets: [aSet({ time: sec, done: true })] });
    const plank = { name: 'Plank', type: 'time' } as const;
    expect(suggestNext([hold(45)], plank, settings()).sets[0].time).toBe(50);
    expect(suggestNext([hold(60)], plank, settings()).sets[0].time).toBe(70);
  });

  it('respects the weight step from Settings', () => {
    const s = suggestNext(history(session(20, [15, 15, 15], [8, 8, 8])), raise, { weightStep: 1 });
    expect(weights(s)[0]).toBe(22); // 2 steps of 1 kg
    expect(weights(suggestNext(history(session(20, [15, 15, 15])), raise, { weightStep: 1 }))[0]).toBe(20); // confirm once first
  });
});

describe('Adding an exercise to today\'s workout (planEntry)', () => {
  const workout = (id: string, startedAt: string, sets: WorkoutSet[]): Workout => aWorkout({
    id, startedAt, finishedAt: startedAt,
    entries: [{ id: 'e' + id, exerciseId: 'bench', sets }],
  });
  const benchPress: Exercise = { id: 'bench', name: 'Bench press', type: 'weight' };
  const done = (weight: number, r: number) => aSet({ id: 's', weight, reps: r, done: true });

  it('starts a new exercise with 3 empty sets and no hint', () => {
    const entry = planEntry(benchPress, { workouts: [], settings: settings(), startedAt: '2026-10-10' });
    expect(entry.sets).toHaveLength(3);
    expect(entry.sets.every((s) => s.weight === null && s.reps === null && !s.done)).toBe(true);
    expect(entry.suggestion).toBeNull();
  });

  it('starts from last time with the suggestion applied, ignoring today\'s own workout', () => {
    const workouts = [
      workout('old', '2026-10-01', [done(60, 8), done(60, 8)]),
      workout('today', '2026-10-10', [done(100, 1)]), // must not count as "last time"
    ];
    const entry = planEntry(benchPress, { workouts, settings: settings(), startedAt: '2026-10-10' });
    // the suggestion is the plan: grey targets, the fields themselves still empty
    expect(entry.sets.map((s) => [s.target!.weight, s.target!.reps])).toEqual([[60, 9], [60, 9]]);
    expect(entry.sets.every((s) => s.weight === null && s.reps === null && !s.done)).toBe(true);
    expect(entry.suggestion).toMatchObject({ kind: 'reps', title: 'One more rep: 60 kg × 9, 9', text: expect.any(String) });
    expect(entry.suggestion!.sets).toEqual([{ weight: 60, reps: 9, time: null }, { weight: 60, reps: 9, time: null }]);
  });

  it('a plan day with more sets than last time repeats the last set as a plan', () => {
    const workouts = [workout('old', '2026-10-01', [done(60, 8), done(60, 8)])];
    const entry = planEntry(benchPress, { workouts, settings: settings(), startedAt: '2026-10-10' }, false, 3);
    expect(entry.sets).toHaveLength(3);
    expect(entry.sets.every((s) => !s.done && s.target!.reps === 9)).toBe(true);
  });
});

describe('Repeating a workout (planWorkout)', () => {
  it('keeps its name, plan day and healthy extras', () => {
    const benchPress: Exercise = { id: 'bench', name: 'Bench press', type: 'weight' };
    const old = aWorkout({ id: 'o', name: 'Push', planId: 'p', dayId: 'd', startedAt: '2026-10-01', finishedAt: '2026-10-01',
      entries: [{ id: 'e', exerciseId: 'bench', extra: true, sets: [aSet({ id: 's', weight: 60, reps: 8, done: true })] }] });
    const w = planWorkout(old, new Map([['bench', benchPress]]), { workouts: [old], settings: settings() }, '2026-10-08');
    expect(w).toMatchObject({ name: 'Push', planId: 'p', dayId: 'd', finishedAt: null });
    expect(w.entries[0].extra).toBe(true);
    expect(planWorkout(null, new Map(), { workouts: [], settings: settings() }).name).toBeUndefined();
  });
});
