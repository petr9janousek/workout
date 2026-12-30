import { describe, expect, it } from 'vitest';
import { FRIEND_COLORS, freeColor, friendColor, friendExercises, friendScope, makeLinkCode, newFriend, pickFriend, progressStats, marksFromShared, readLinkCode, slotData, strengthChange, theirSlot, trainingNow } from './together.ts';
import { DEFAULT_SETTINGS } from './settings.ts';
import { lastSession } from './workouts.ts';
import { indexById } from './exercises.ts';
import { aPartner, aSet, aWorkout } from './testing.ts';
import type { Exercise } from './types.ts';

const squat: Exercise = { id: 'sq', name: 'Squat', type: 'weight' };
const plank: Exercise = { id: 'pl', name: 'Plank', type: 'time' };
const byId = indexById([squat, plank]);

const workout = aWorkout({
  id: 'w1',
  name: 'Full body C',
  startedAt: '2026-11-28T10:00:00.000Z',
  partners: [aPartner({ id: 'local' })],
  together: { friendId: 'f' },
  entries: [
    { id: 'e1', exerciseId: 'sq', sets: [aSet({ id: 's1', weight: 60, reps: 8, done: true }), aSet({ id: 's2', weight: null, reps: null, target: { weight: 60, reps: 8 }, done: false })] },
    { id: 'e2', exerciseId: 'pl', extra: true, sets: [aSet({ id: 's3', time: 45, done: false })] },
  ],
});
const lastWeek = aWorkout({
  id: 'old', startedAt: '2026-11-21T10:00:00.000Z', finishedAt: '2026-11-21T11:00:00.000Z',
  entries: [{ id: 'o1', exerciseId: 'sq', sets: [aSet({ id: 'o', weight: 57.5, reps: 8, done: true })] }],
});
const shared = () => slotData({ name: 'Petr', workout, exercisesById: byId, workouts: [lastWeek], settings: { ...DEFAULT_SETTINGS, trackRpe: true } });

describe('Training together: linking', () => {
  it('reads back its own link code', () => {
    const code = makeLinkCode({ pair: 'p'.repeat(22), key: 'k'.repeat(43), name: 'Petr' });
    expect(readLinkCode(code)).toEqual({ pair: 'p'.repeat(22), key: 'k'.repeat(43), name: 'Petr' });
  });

  it('explains what went wrong with other codes', () => {
    expect(() => readLinkCode({ kind: 'pass' })).toThrow(/not a code for linking/);
    expect(() => readLinkCode({ kind: 'link', v: 2 })).toThrow(/another version/);
  });

  it('picks the friend chosen last, else the first one', () => {
    const anna = newFriend({ name: 'Anna', pair: 'A', key: 'k', slot: 'a' });
    const tom = newFriend({ name: 'Tom', pair: 'T', key: 'k', slot: 'b' });
    expect(pickFriend([anna, tom], 'T')).toBe(tom);
    expect(pickFriend([anna, tom], 'gone')).toBe(anna);
    expect(pickFriend([], null)).toBe(null);
  });
});

describe('Training together: what the friend sees', () => {
  it('sends the workout as it is, without partners on your phone or the sharing', () => {
    const training = shared().training!;
    expect(training.workout.entries).toEqual(workout.entries);
    expect(training.workout.partners).toBeUndefined();
    expect(training.workout.together).toBeUndefined();
    expect(training.exercises.map((e) => e.name)).toEqual(['Squat', 'Plank']);
    expect(training.settings.trackRpe).toBe(true);
  });

  it('draws as their own page: their exercises by their ids, and last time', () => {
    const scope = friendScope(shared().training!);
    expect(scope.exercisesById.get('sq')!.name).toBe('Squat');
    expect(lastSession(scope.workouts, 'sq', workout.startedAt)!.sets[0]).toMatchObject({ weight: 57.5, reps: 8 });
    expect(scope.settings.trackRpe).toBe(true);
  });

  it('is not training without a workout, after four hours, or from an older version', () => {
    expect(slotData({ name: 'Petr', exercisesById: byId }).training).toBe(null);
    const read = { data: shared(), age: 0 };
    expect(trainingNow(read, Date.parse('2026-11-28T11:00:00Z'))).toBeTruthy();
    expect(trainingNow(read, Date.parse('2026-11-28T14:30:00Z'))).toBe(null);
    const older = JSON.parse('{"training":{"title":"old","entries":[]}}'); // as an older app sent it
    expect(trainingNow({ data: older })).toBe(null);
    expect(trainingNow(null)).toBe(null);
  });

  it('lists the friend’s exercises in order, leaving out extras', () => {
    const training = shared().training!;
    expect(friendExercises(training)).toEqual([{ name: 'Squat', type: 'weight' }]);
  });
});

describe('Training together: friends', () => {
  it('gives a new friend a colour no other friend has, and the other phone the other slot', () => {
    expect(freeColor([])).toBe(FRIEND_COLORS[0]);
    expect(freeColor([{ color: FRIEND_COLORS[0] }, { color: FRIEND_COLORS[2] }])).toBe(FRIEND_COLORS[1]);
    expect(friendColor({ id: 'x' }, [{ id: 'y' }, { id: 'x' }])).toBe(FRIEND_COLORS[1]);
    expect(theirSlot({ slot: 'a' })).toBe('b');
    expect(theirSlot({ slot: 'b' })).toBe('a');
  });
});

describe('Training together: progress numbers', () => {
  const day = (iso: string, weight: number, reps = 8) => aWorkout({
    id: iso, startedAt: iso, finishedAt: iso,
    entries: [{ id: `e${iso}`, exerciseId: 'sq', sets: [aSet({ id: `s${iso}`, weight, reps, done: true })] }],
  });
  const now = new Date('2026-11-28T18:00:00Z'); // a Saturday
  const workouts = [day('2026-11-27T10:00:00Z', 66), day('2026-11-25T10:00:00Z', 64), day('2026-10-20T10:00:00Z', 60)];

  it('compares the best set of the last 4 weeks with the 4 before', () => {
    expect(strengthChange(workouts, now)).toBeCloseTo(0.1); // 66 kg × 8 against 60 kg × 8
    expect(strengthChange(workouts.slice(0, 2), now)).toBe(null); // nothing before to compare with
  });

  it('counts this week, active days, records and the streak', () => {
    const stats = progressStats({ workouts, settings: { ...DEFAULT_SETTINGS, weeklyGoal: 2 }, exercisesById: byId, now });
    expect(stats).toMatchObject({ v: 1, week: { days: 2, goal: 2 }, streak: 1, activeDays30: 2, activeMinutes: 0 });
    expect(stats.records30).toBeGreaterThan(0);
  });

  it('shares training days (12 weeks) and muscles this week for the calendar and map, never the workouts', () => {
    const stats = progressStats({ workouts, settings: { ...DEFAULT_SETTINGS, body: 'female' }, exercisesById: byId, now });
    expect(Object.keys(stats.days!).sort()).toEqual(['2026-10-20', '2026-11-25', '2026-11-27']);
    expect(Object.values(stats.days!)).toEqual(['g', 'g', 'g']);
    expect(stats.muscles!.quads).toBeGreaterThan(0); // squats in the last 7 days
    expect(stats.body).toBe('female');
    expect(JSON.stringify(stats)).not.toMatch(/Squat|sets|entries/);
    expect(marksFromShared({ a: 'g', b: 'a', c: 'b' })).toEqual({ a: { gym: true, active: false }, b: { gym: false, active: true }, c: { gym: true, active: true } });
  });
});
