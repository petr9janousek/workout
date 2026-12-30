// Tests for plans.ts and planTemplates.ts: going through a plan's days, starting
// a plan day, and checking that every ready-made plan is sensible.

import { describe, it, expect } from 'vitest';
import { createPlan, createDay, nextDayIndex, startPlanDay, planFromTemplate, planMuscleSets, moveItem, setItemSets, plansUsing, sessionMinutes, dayToDo, templateDays, addItem, swapInPlan } from './plans.ts';
import { withExtras, EXTRAS } from './extras.ts';
import { PLAN_TEMPLATES, templatesForDays, defaultDayNames, isRecommended, MAIN_MUSCLES, targetRange } from './planTemplates.ts';
import { createExercise, indexById, typeOf } from './exercises.ts';
import { guessMuscles } from './muscles.ts';
import { aSet, settingsWith } from './testing.ts';
import type { PlanTemplate } from './planTemplates.ts';
import type { Exercise, PlanDay, Workout } from './types.ts';

const bench: Exercise = { id: 'bench', name: 'Bench press', type: 'weight' };
const row: Exercise = { id: 'row', name: 'Barbell row', type: 'weight' };
const exercises = indexById([bench, row]);
const plan = createPlan('PPL', [createDay('Push', [{ exerciseId: 'bench', sets: 4 }]), createDay('Pull', [{ exerciseId: 'row', sets: 3 }]), createDay('Legs')]);
const [push, pull, legs] = plan.days;
const done = (w: number, r: number) => aSet({ id: Math.random() + '', weight: w, reps: r, done: true });
const workout = (date: string, day: PlanDay, extra: Partial<Workout> = {}): Workout => ({
  id: date, startedAt: date, finishedAt: date, notes: '', planId: plan.id, dayId: day.id, name: day.name, entries: [], ...extra,
});

describe('Which day is next', () => {
  it('starts with the first day', () => {
    expect(nextDayIndex(plan, [])).toBe(0);
  });
  it('is the day after the last one done', () => {
    expect(nextDayIndex(plan, [workout('2026-10-01', push), workout('2026-10-03', pull)])).toBe(2);
  });
  it('goes back to the first day after the last one', () => {
    expect(nextDayIndex(plan, [workout('2026-10-05', legs)])).toBe(0);
  });
  it('ignores workouts from other plans and unfinished ones', () => {
    const other = workout('2026-10-06', legs, { planId: 'other' });
    const inProgress = workout('2026-10-07', pull, { finishedAt: null });
    expect(nextDayIndex(plan, [workout('2026-10-01', push), other, inProgress])).toBe(1);
  });
});

describe('Starting a plan day', () => {
  const ctx = { workouts: [{ ...workout('2026-10-01', push), entries: [{ id: 'e', exerciseId: 'bench', sets: [done(60, 8), done(60, 8)] }] }], settings: settingsWith() };

  it('uses the planned number of sets, filled from last time with the suggestion', () => {
    const w = startPlanDay(plan, push, exercises, ctx, '2026-10-08');
    expect(w.entries[0].sets).toHaveLength(4); // planned 4, last time only 2
    expect(w.entries[0].sets.map((s) => [s.target!.weight, s.target!.reps])).toEqual([[60, 9], [60, 9], [60, 9], [60, 9]]); // grey plans
  });
  it('remembers the plan, the day and its name', () => {
    expect(startPlanDay(plan, pull, exercises, ctx)).toMatchObject({ name: 'Pull', planId: plan.id, dayId: pull.id, finishedAt: null });
  });
  it('starts a new exercise with the planned number of empty sets', () => {
    const w = startPlanDay(plan, pull, exercises, ctx);
    expect(w.entries[0].sets).toHaveLength(3);
    expect(w.entries[0].sets[0].weight).toBeNull();
  });
  it('healthy extras stay marked in the workout, so they can be skipped', () => {
    const p = createPlan('x', [createDay('A', [{ exerciseId: 'row', sets: 3 }, { exerciseId: 'bench', sets: 2, extra: true }])]);
    expect(startPlanDay(p, p.days[0], exercises, ctx).entries.map((e) => Boolean(e.extra))).toEqual([false, true]);
  });
  it('skips exercises that were deleted', () => {
    const p = createPlan('x', [createDay('A', [{ exerciseId: 'gone', sets: 3 }, { exerciseId: 'row', sets: 3 }])]);
    expect(startPlanDay(p, p.days[0], exercises, ctx).entries).toHaveLength(1);
  });
});

describe('Editing a day', () => {
  const day = createDay('A', [{ exerciseId: 'a', sets: 3 }, { exerciseId: 'b', sets: 3 }]);
  it('moves exercises up and down, not past the ends', () => {
    expect(moveItem(day, 1, -1).items.map((i) => i.exerciseId)).toEqual(['b', 'a']);
    expect(moveItem(day, 0, -1)).toBe(day);
  });
  it('keeps the number of sets between 1 and 10', () => {
    expect(setItemSets(day, 0, 0).items[0].sets).toBe(1);
    expect(setItemSets(day, 0, 12).items[0].sets).toBe(10);
  });
  it('knows which plans use an exercise', () => {
    expect(plansUsing([plan], 'row')).toEqual([plan]);
    expect(plansUsing([plan], 'squat')).toEqual([]);
  });
});

describe('Ready-made plans', () => {
  // Build each template with fresh exercises, like the app does.
  const build = (template: PlanTemplate) => {
    const list: Exercise[] = [];
    const idForName = (name: string) => (list.find((e) => e.name === name) || list[list.push(createExercise(name)) - 1]).id;
    const p = planFromTemplate(template, idForName);
    return { plan: p, weekly: planMuscleSets(p, indexById(list)) };
  };

  it('only use exercise names the app recognises (type and muscles)', () => {
    for (const t of PLAN_TEMPLATES) {
      for (const [, items] of t.days) {
        for (const [name] of items) {
          expect(Object.keys(guessMuscles(name)), name).not.toHaveLength(0);
          expect(typeOf({ name }), name).toBeTruthy();
        }
      }
    }
  });

  it('every plan gives each main muscle about 10 sets a week (or what its focus says)', () => {
    for (const t of PLAN_TEMPLATES) {
      const { weekly } = build(t);
      for (const muscle of MAIN_MUSCLES) {
        const [lo, hi] = targetRange(t, muscle);
        expect(weekly[muscle] || 0, `${t.name} (${t.days.length} days): ${muscle}`).toBeGreaterThanOrEqual(lo);
        expect(weekly[muscle] || 0, `${t.name} (${t.days.length} days): ${muscle}`).toBeLessThanOrEqual(hi);
      }
    }
  });

  it('more days means shorter sessions, for the same weekly work', () => {
    const minutes = (id: string) => Math.max(...templateDays(PLAN_TEMPLATES.find((t) => t.id === id)!).map((d) => sessionMinutes(d.items)));
    expect(minutes('full-body-2')).toBeGreaterThan(minutes('full-body-3'));
    expect(minutes('full-body-3')).toBeGreaterThan(minutes('ppl-6'));
    expect(minutes('ppl-6')).toBeLessThanOrEqual(40);
  });

  it('healthy extras add a core exercise and one of grip / upper back / balance to every day', () => {
    for (const t of PLAN_TEMPLATES) {
      for (const [, items] of withExtras(t).days) {
        const extras = items.filter((i) => i[2]);
        expect(extras, t.name).toHaveLength(2);
        expect(EXTRAS.core.map(([n]) => n)).toContain(extras[0][0]);
        expect(new Set(items.map(([n]) => n)).size, `${t.name}: no exercise twice in a day`).toBe(items.length);
      }
    }
  });

  it('extras rotate: a 3-day plan covers grip, upper back and balance', () => {
    const extraNames = withExtras(PLAN_TEMPLATES.find((t) => t.id === 'full-body-3')!).days.map(([, items]) => items[items.length - 1][0]);
    expect(extraNames).toEqual([EXTRAS.grip[0][0], EXTRAS.upperBack[0][0], EXTRAS.balance[0][0]]);
  });

  it('an exercise added to a day goes before its healthy extras', () => {
    const day = createDay('A', [{ exerciseId: 'squat', sets: 3 }, { exerciseId: 'plank', sets: 2, extra: true }]);
    expect(addItem(day, 'bench').items.map((i) => i.exerciseId)).toEqual(['squat', 'bench', 'plank']);
    expect(addItem(createDay('B'), 'bench').items).toEqual([{ exerciseId: 'bench', sets: 3 }]);
  });

  it('extras are marked in the plan made from the template', () => {
    const { plan } = build(withExtras(PLAN_TEMPLATES[0]));
    expect(plan.days[0].items.filter((i) => i.extra)).toHaveLength(2);
    expect(plan.days[0].items[0].extra).toBeUndefined();
  });

  it('there is a ready-made plan for 2 to 6 days a week', () => {
    for (const days of [2, 3, 4, 5, 6]) expect(templatesForDays(days).length, `${days} days`).toBeGreaterThan(0);
  });

  it('Hourglass: glutes and shoulders get the most work, thighs only a little, no heavy oblique work', () => {
    for (const t of PLAN_TEMPLATES.filter((t) => t.for === 'female')) {
      const { weekly } = build(t);
      const ranked = Object.keys(weekly).sort((a, b) => weekly[b] - weekly[a]);
      expect(ranked[0], t.id).toBe('glutes');
      expect(weekly.shoulders, t.id).toBeGreaterThanOrEqual(10);
      expect(weekly.quads, t.id).toBeLessThanOrEqual(4);
      expect(weekly.obliques || 0, t.id).toBeLessThanOrEqual(2);
    }
  });

  it('V-taper: lats and shoulders get far more work than legs', () => {
    for (const t of PLAN_TEMPLATES.filter((t) => t.for === 'male')) {
      const { weekly } = build(t);
      expect(weekly.lats, t.id).toBeGreaterThanOrEqual(10);
      expect(weekly.shoulders, t.id).toBeGreaterThanOrEqual(15);
      expect(weekly.quads, t.id).toBeLessThan(weekly.lats);
    }
  });

  it('plans made for your body come first; the others are still shown', () => {
    const forHer = templatesForDays(3, 'female');
    expect(forHer[0].id).toBe('hourglass-3');
    expect(isRecommended(forHer[0], 'female')).toBe(true);
    expect(forHer.length).toBe(templatesForDays(3).length);
    expect(templatesForDays(4, 'male')[0].id).toBe('v-taper-4');
    // Without a body chosen, the general plans come first.
    expect(templatesForDays(3)[0].for).toBeUndefined();
  });

  it('suggests day names for a plan of your own', () => {
    expect(defaultDayNames(3)).toEqual(['Push', 'Pull', 'Legs']);
    expect(defaultDayNames(7)).toHaveLength(7);
  });
});

describe('swapInPlan', () => {
  it('swaps on that day only, keeping sets and extras', () => {
    const plan = createPlan('P', [
      { id: 'a', name: 'A', items: [{ exerciseId: 'row', sets: 3 }, { exerciseId: 'plank', sets: 2, extra: true }] },
      { id: 'b', name: 'B', items: [{ exerciseId: 'row', sets: 4 }] },
    ]);
    const out = swapInPlan(plan, 'a', 'row', 'dbrow');
    expect(out.days[0].items[0]).toEqual({ exerciseId: 'dbrow', sets: 3 });
    expect(out.days[0].items[1].extra).toBe(true);
    expect(out.days[1].items[0].exerciseId).toBe('row');
    expect(plan.days[0].items[0].exerciseId).toBe('row');
  });
});

describe('The Home checkboxes', () => {
  const items = [{ exerciseId: 'bench', sets: 3 }, { exerciseId: 'row', sets: 3 }, { exerciseId: 'plank', sets: 2, extra: true }];
  it('takes the warm-up out of the minutes, and adds stretching', () => {
    const all = sessionMinutes(items, 90);
    expect(sessionMinutes(items, 90, { warmUp: false })).toBe(all - 5);
    expect(sessionMinutes(items, 90, { moreMinutes: 5 })).toBe(all + 5);
  });
  it('leaves the healthy extras out only when they are unticked', () => {
    const day = createDay('Push', items);
    expect(dayToDo(day, {}).items).toHaveLength(3);
    expect(dayToDo(day, { healthyExtras: true }).items).toHaveLength(3);
    expect(dayToDo(day, { healthyExtras: false }).items.map((i) => i.exerciseId)).toEqual(['bench', 'row']);
  });
  it('starts a plan day without the extras when they are unticked', () => {
    const withPlank = createPlan('P', [createDay('Push', items)]);
    const ex = indexById<Exercise>([bench, row, { id: 'plank', name: 'Plank', type: 'time' }]);
    const on = startPlanDay(withPlank, withPlank.days[0], ex, { workouts: [], settings: settingsWith() });
    const off = startPlanDay(withPlank, withPlank.days[0], ex, { workouts: [], settings: settingsWith({ healthyExtras: false }) });
    expect(on.entries).toHaveLength(3);
    expect(off.entries.map((e) => e.exerciseId)).toEqual(['bench', 'row']);
  });
});
