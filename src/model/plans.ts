// Plans (splits): a list of training days you go through in order,
// e.g. Push → Pull → Legs → Push → …
//
// A plan is a plain object, saved as one record in the database:
//   { id, name, templateId, createdAt, days: [day, …] }
//   day:  { id, name, items: [{ exerciseId, sets, extra?, superset? }] }
//         sets = planned number of sets; extra = a healthy extra (extras.js);
//         superset = the same short value on two items next to each other
//         (supersets.js)
//
// Days have no weekday on purpose: the next day is simply the one after the
// last one you did, so a missed gym day never breaks the plan.

import { newId } from './ids.ts';
import { finishedWorkouts, createWorkout } from './workouts.ts';
import { planEntry } from './progression.ts';
import { muscleSets, addLoads } from './muscles.ts';
import { tidy, moveIn, partnerOf, groups } from './supersets.ts';
import type { PlanTemplate, TemplateItem } from './planTemplates.ts';
import type { ExercisesById, Plan, PlanDay, PlanItem, Settings, Workout } from './types.ts';

// What sessionMinutes needs of an item (a plan's, or a template's).
type Timed = { sets: number; extra?: boolean; superset?: string };

export const createDay = (name: string, items: PlanItem[] = []): PlanDay => ({ id: newId(), name, items });

export function createPlan(name: string, days: PlanDay[] = [], templateId: string | null = null): Plan {
  return { id: newId(), name, templateId, createdAt: new Date().toISOString(), days };
}

// A plan from a template (planTemplates.js).
// idForName(name) → the id of the exercise with that name (creating it if needed).
export function planFromTemplate(template: PlanTemplate, idForName: (name: string) => string): Plan {
  const days = template.days.map(([name, items]) =>
    createDay(
      name,
      templateItems(items).map(({ name: exerciseName, ...item }) => ({ exerciseId: idForName(exerciseName), ...item })),
    ),
  );
  return createPlan(template.name, days, template.id);
}

// A template day's items ([exercise, sets, extra?, superset?], see
// planTemplates.js) as { name, sets, extra?, superset? }: each two next to
// each other marked as a superset become one pair.
function templateItems(items: TemplateItem[]) {
  let open = -1; // the first of a pair still waiting for its second
  const list = items.map(([name, sets, extra, superset], i) => {
    const at = superset && open >= 0 ? open : i;
    open = superset && open < 0 ? i : -1;
    return { name, sets, ...(extra ? { extra: true } : {}), ...(superset ? { superset: `t${at}` } : {}) };
  });
  return tidy(list);
}

// The most recent finished workout that was a day of this plan.
export const lastPlanWorkout = (plan: Plan, workouts: Workout[]) => finishedWorkouts(workouts).find((w) => w.planId === plan.id) || null;

// Which day is next: the one after the last one done (wrapping round), or the first.
export function nextDayIndex(plan: Plan, workouts: Workout[]) {
  const last = lastPlanWorkout(plan, workouts);
  const index = last ? plan.days.findIndex((d) => d.id === last.dayId) : -1;
  return plan.days.length ? (index + 1) % plan.days.length : 0;
}

// Planned sets per muscle for one day, and for the whole plan (one round = one week).
export const dayMuscleSets = (day: PlanDay, exercisesById: ExercisesById) => muscleSets(day.items, exercisesById);
export const planMuscleSets = (plan: Plan, exercisesById: ExercisesById) => addLoads(plan.days.map((d) => dayMuscleSets(d, exercisesById)));

// The plan with one exercise swapped for another on one day (a swap during
// a workout, kept for next time too). Sets and healthy-extra marks stay.
export function swapInPlan(plan: Plan, dayId: string, fromId: string, toId: string): Plan {
  const swap = (item: PlanItem) => (item.exerciseId === fromId ? { ...item, exerciseId: toId } : item);
  return { ...plan, days: plan.days.map((d) => (d.id === dayId ? { ...d, items: d.items.map(swap) } : d)) };
}

export const totalSets = (day: { items: Timed[] }) => day.items.reduce((sum, item) => sum + item.sets, 0);

// About how long a session takes: each set ≈ 45 s of work plus your rest
// time, extras ≈ 1½ min a set (short holds, little rest), plus ~5 min to
// warm up. A superset rests once per round (after both). Rounded to 5 minutes.
//   warmUp: false leaves the warm-up out; moreMinutes: added (stretching)
export function sessionMinutes(items: Timed[], restSeconds = 120, { warmUp = true, moreMinutes = 0 } = {}) {
  const time = (i: Timed) => i.sets * (i.extra ? 1.5 : (45 + restSeconds) / 60);
  const pairTime = ([a, b]: Timed[]) => ((a.sets + b.sets) * 45 + Math.max(a.sets, b.sets) * restSeconds) / 60;
  const minutes = groups(items).reduce((sum, g) => sum + (g.items.length === 2 ? pairTime(g.items) : time(g.items[0])), warmUp ? 5 : 0) + moreMinutes;
  return Math.round(minutes / 5) * 5;
}

// The day as it will be done: without its healthy extras when they're
// unticked on Home (settings.healthyExtras).
export const dayToDo = (day: PlanDay, settings: Partial<Pick<Settings, 'healthyExtras'>> | null | undefined): PlanDay => (settings?.healthyExtras === false ? { ...day, items: day.items.filter((i) => !i.extra) } : day);

// "~45 min", or "~45–55 min" when the days differ.
// "8 exercises · 20 sets · ~45 min", each number kept with its word when the
// line wraps. withExercises: false leaves out the exercise count.
export function dayLine(day: PlanDay, restSeconds: number, withExercises = true) {
  const parts = [`${totalSets(day)}\u00a0sets`];
  if (withExercises) parts.unshift(`${day.items.length}\u00a0exercises`);
  if (day.items.length) parts.push(`~${sessionMinutes(day.items, restSeconds)}\u00a0min`);
  return parts.join(' · ');
}

export function minutesLabel(days: { items: Timed[] }[], restSeconds: number) {
  const all = days.filter((d) => d.items.length).map((d) => sessionMinutes(d.items, restSeconds));
  if (!all.length) return '';
  const lo = Math.min(...all), hi = Math.max(...all);
  return lo === hi ? `~${lo}\u00a0min` : `~${lo}–${hi}\u00a0min`; // \u00a0: "min" never wraps alone
}

// Template days ([name, [[exercise, sets, extra?, superset?]]]) in the shape above.
export const templateDays = (template: PlanTemplate) =>
  template.days.map(([name, items]) => ({ name, items: templateItems(items).map(({ sets, extra, superset }) => ({ sets, extra, superset })) }));

// Today's workout for a plan day: each exercise with the planned number of
// sets, filled from last time with the progression suggestion applied.
// ctx: { workouts, settings }
export function startPlanDay(
  plan: Plan,
  day: PlanDay,
  exercisesById: ExercisesById,
  ctx: { workouts: Workout[]; settings: Settings },
  startedAt = new Date().toISOString(),
): Workout {
  const entries = dayToDo(day, ctx.settings).items
    .filter((item) => exercisesById.has(item.exerciseId))
    .map((item) => {
      const entry = planEntry(exercisesById.get(item.exerciseId)!, { ...ctx, startedAt }, false, item.sets);
      return { ...entry, ...(item.extra ? { extra: true } : {}), ...(item.superset ? { superset: item.superset } : {}) };
    });
  return createWorkout(tidy(entries), startedAt, { name: day.name, planId: plan.id, dayId: day.id });
}

// Is an exercise used anywhere in these plans? (Then it can't be deleted.)
export const plansUsing = (plans: Plan[], exerciseId: string) =>
  plans.filter((p) => p.days.some((d) => d.items.some((i) => i.exerciseId === exerciseId)));

// ---- Editing (each returns a new plan/day; nothing is changed in place) ----

export const updateDay = (plan: Plan, dayId: string, change: (day: PlanDay) => PlanDay): Plan => ({ ...plan, days: plan.days.map((d) => (d.id === dayId ? change(d) : d)) });

// A new exercise goes before the healthy extras, which stay last as a finisher
// (after a superset, not between its two).
export function addItem(day: PlanDay, exerciseId: string, sets = 3): PlanDay {
  let at = day.items.findIndex((i) => i.extra);
  if (at === -1) at = day.items.length;
  else if (partnerOf(day.items, at) === at - 1) at++;
  const items = [...day.items];
  items.splice(at, 0, { exerciseId, sets });
  return { ...day, items };
}

export const setItemSets = (day: PlanDay, index: number, sets: number): PlanDay => ({
  ...day,
  items: day.items.map((item, i) => (i === index ? { ...item, sets: Math.max(1, Math.min(10, sets)) } : item)),
});

export const removeItem = (day: PlanDay, index: number): PlanDay => ({ ...day, items: tidy(day.items.filter((_, i) => i !== index)) });

// Move an item up (−1) or down (+1); a superset moves as one (moveIn).
export function moveItem(day: PlanDay, index: number, by: number): PlanDay {
  const items = moveIn(day.items, index, by);
  return items === day.items ? day : { ...day, items };
}
