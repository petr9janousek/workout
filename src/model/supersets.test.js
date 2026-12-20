// Tests for supersets.js: pairs of exercises done back to back.

import { describe, it, expect } from 'vitest';
import { partnerOf, groups, tidy, linkWithNext, linkWith, unlink, moveIn, otherWayRound, supersetNext } from './supersets.js';
import { addItem, removeItem, startPlanDay, createPlan, createDay, planFromTemplate, sessionMinutes } from './plans.js';
import { PLAN_TEMPLATES } from './planTemplates.js';
import { joinYourWorkout, nextTurn, changeFor } from './partner.js';
import { finishWorkout, createWorkout } from './workouts.js';
import { indexById } from './exercises.js';

const ids = (list) => list.map((x) => x.id);
const list = (...pairs) => pairs.flatMap((p, k) => (Array.isArray(p) ? p.map((id) => ({ id, superset: `s${k}` })) : [{ id: p }]));

describe('Supersets', () => {
  it('pairs only two next to each other', () => {
    const l = list('x', ['a', 'b'], 'y');
    expect(partnerOf(l, 1)).toBe(2);
    expect(partnerOf(l, 2)).toBe(1);
    expect(partnerOf(l, 0)).toBe(-1);
    expect(groups(l).map((g) => ids(g.items))).toEqual([['x'], ['a', 'b'], ['y']]);
    // apart, the two aren't a pair any more, and tidy drops the leftovers
    const apart = [l[1], l[0], l[2]];
    expect(partnerOf(apart, 0)).toBe(-1);
    expect(tidy(apart).some((x) => x.superset)).toBe(false);
  });

  it('links with the next one and unlinks', () => {
    const l = linkWithNext(list('x', 'a', 'b'), 1);
    expect(partnerOf(l, 1)).toBe(2);
    // linking b with a new neighbour takes it out of its pair
    const moved = linkWithNext([...l, { id: 'c' }], 2);
    expect(partnerOf(moved, 2)).toBe(3);
    expect(moved[1].superset).toBeUndefined();
    expect(unlink(l, 2).some((x) => x.superset)).toBe(false);
  });

  it('links with any other one, which moves right after it', () => {
    const l = list('a', 'b', 'c', 'd');
    expect(ids(linkWith(l, 0, 3))).toEqual(['a', 'd', 'b', 'c']);
    expect(partnerOf(linkWith(l, 0, 3), 0)).toBe(1);
    expect(ids(linkWith(l, 3, 0))).toEqual(['b', 'c', 'd', 'a']);
    expect(partnerOf(linkWith(l, 3, 0), 2)).toBe(3);
    const paired = list('x', ['a', 'b']);
    expect(linkWith(paired, 0, 1)).toBe(paired); // not one already in a pair
  });

  it('moves a pair as one, and swaps inside it', () => {
    const l = list('x', ['a', 'b'], 'y');
    expect(ids(moveIn(l, 1, -1))).toEqual(['a', 'b', 'x', 'y']);
    expect(ids(moveIn(l, 2, 1))).toEqual(['x', 'y', 'a', 'b']);
    expect(ids(moveIn(l, 1, 1))).toEqual(['x', 'b', 'a', 'y']);
    expect(partnerOf(moveIn(l, 1, 1), 1)).toBe(2);
    expect(ids(moveIn(l, 0, 1))).toEqual(['a', 'b', 'x', 'y']); // jumps over the pair
    expect(moveIn(l, 0, -1)).toBe(l);
  });

  it('is the other way round for a partner', () => {
    expect(ids(otherWayRound(list('x', ['a', 'b'])))).toEqual(['x', 'b', 'a']);
  });

  it('after a set of the first, the second is next; after both, a rest', () => {
    const e = (id, done) => ({ id, superset: 's', sets: [{ done: done > 0 }, { done: done > 1 }] });
    expect(supersetNext([e('a', 1), e('b', 0)], 0).id).toBe('b');
    expect(supersetNext([e('a', 1), e('b', 1)], 1)).toBe(null);
    expect(supersetNext([e('a', 2), e('b', 2)], 0)).toBe(null);
  });

  it('stays together in plans and workouts', () => {
    const items = [{ exerciseId: 'a', sets: 3 }, { exerciseId: 'b', sets: 3 }, { exerciseId: 'c', sets: 2, extra: true }];
    const day = { ...createDay('Day', linkWithNext(items, 1)) };
    // a new exercise goes after the pair, not between the two
    expect(addItem(day, 'n').items.map((i) => i.exerciseId)).toEqual(['a', 'b', 'c', 'n']);
    expect(removeItem(day, 1).items.some((i) => i.superset)).toBe(false);
    const plan = createPlan('P', [day]);
    const exercises = indexById(['a', 'b', 'c'].map((id) => ({ id, name: id.toUpperCase(), type: 'weight' })));
    const workout = startPlanDay(plan, day, exercises, { workouts: [], settings: {} });
    expect(partnerOf(workout.entries, 1)).toBe(2);
    // a partner doing the same workout: the pair the other way round
    const tom = joinYourWorkout('Tom', workout);
    expect(tom.workout.entries.map((e) => e.exerciseId)).toEqual(['a', 'c', 'b']);
    // finishing without the first one done: no pair left
    const done = { ...workout, entries: workout.entries.map((x, i) => ({ ...x, sets: i === 1 ? [] : x.sets.map((s) => ({ ...s, done: true, weight: 10, reps: 5 })) })) };
    expect(finishWorkout(done).workout.entries.some((x) => x.superset)).toBe(false);
  });

  it('taking turns: the other person goes on with either of the two', () => {
    const nameOf = (id) => id.toUpperCase();
    const s = (done) => ({ id: Math.random() + '', done });
    const me = { id: 'me', nameOf, entries: [{ exerciseId: 'a', superset: 'x', sets: [s(true), s(false)] }, { exerciseId: 'b', superset: 'x', sets: [s(false), s(false)] }] };
    const her = { id: 'd', nameOf, entries: [{ exerciseId: 'b', superset: 'x', sets: [s(false), s(false)] }, { exerciseId: 'a', superset: 'x', sets: [s(false), s(false)] }] };
    // she's on B (her first) while you did A
    expect(nextTurn([me, her], 'me', ['A', 'B'], 'now')).toMatchObject({ person: 'd', exercise: 'b', label: 'B' });
    // through changeFor: ticking A passes the turn to her on B
    const workout = { ...createWorkout([{ ...me.entries[0], sets: [s(false), s(false)] }, me.entries[1]]), partners: [{ id: 'd', turns: true, workout: { entries: her.entries } }] };
    const ticked = { ...workout, entries: me.entries };
    expect(changeFor(workout, 'me', ticked, (_, id) => id.toUpperCase(), 'now').turn).toMatchObject({ person: 'd', exercise: 'b' });
  });

  it('ready-made plans: pairs of small exercises, none in the beginner plans', () => {
    const plan = (id) => planFromTemplate(PLAN_TEMPLATES.find((t) => t.id === id), (name) => name);
    const pairs = (day) => groups(day.items).filter((g) => g.items.length === 2).map((g) => g.items.map((i) => i.exerciseId));
    const arms = plan('bro-5').days.find((d) => d.name === 'Arms');
    expect(pairs(arms)).toEqual([['Dumbbell curl', 'Triceps pushdown'], ['Hammer curl', 'Overhead triceps extension']]);
    for (const id of ['healthy-2', 'full-body-2', 'full-body-3']) expect(plan(id).days.flatMap(pairs), id).toEqual([]);
    const big = ['Squat', 'Deadlift', 'Bench press', 'Romanian deadlift', 'Overhead press', 'Pull-up', 'Barbell row'];
    for (const t of PLAN_TEMPLATES) expect(plan(t.id).days.flatMap(pairs).flat().filter((n) => big.includes(n)), t.id).toEqual([]);
  });

  it('a superset makes the session shorter (one rest per round)', () => {
    const items = [{ sets: 3 }, { sets: 3 }];
    const paired = linkWithNext(items, 0);
    expect(sessionMinutes(paired, 120, { warmUp: false })).toBeLessThan(sessionMinutes(items, 120, { warmUp: false }));
  });
});
