// Plan files: a plan you can send to someone (a partner, a trainee) and they
// import it. Exercises go by name, with their type and muscles, so the plan
// works on a phone that has never seen them. No workouts, no weights.
//
//   { app: 'workout', kind: 'plan', version: 1,
//     plan: { name, days: [{ name, items: [{ name, type, muscles?, sets, extra?, superset? }] }] } }

import { exercisesByName, typeOf } from './exercises.ts';
import { createDay, createPlan } from './plans.ts';
import { tidy } from './supersets.ts';
import type { WireExercise } from './partner.ts';
import type { Exercise, ExercisesById, Plan } from './types.ts';

export interface FilePlan {
  name: string;
  days: { name: string; items: (WireExercise & { sets: number; extra?: boolean; superset?: string })[] }[];
}
export interface PlanFile {
  app: 'workout';
  kind: 'plan';
  version: 1;
  plan: FilePlan;
}

export function planToFile(plan: Plan, exercisesById: ExercisesById): PlanFile {
  return {
    app: 'workout',
    kind: 'plan',
    version: 1,
    plan: {
      name: plan.name,
      days: plan.days.map((day) => ({
        name: day.name,
        items: tidy(day.items.filter((item) => exercisesById.has(item.exerciseId)))
          .map((item) => {
            const e = exercisesById.get(item.exerciseId)!;
            return {
              name: e.name,
              type: typeOf(e),
              ...(e.muscles ? { muscles: e.muscles } : {}),
              sets: item.sets,
              ...(item.extra ? { extra: true } : {}),
              ...(item.superset ? { superset: item.superset } : {}),
            };
          }),
      })),
    },
  };
}

// File text → the plan in the file, or an Error saying what's wrong.
export function readPlanFile(text: string): FilePlan {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('This file is not a Workout plan.');
  }
  if (data?.app === 'workout' && data.kind !== 'plan') throw new Error('This is a backup, not a plan. Restore it in Settings → Backup.');
  const plan = data?.plan;
  if (data?.app !== 'workout' || data.kind !== 'plan' || !plan?.name || !Array.isArray(plan.days)) {
    throw new Error('This file is not a Workout plan.');
  }
  for (const day of plan.days) {
    if (!day?.name || !Array.isArray(day.items) || day.items.some((i: { name?: string; sets?: number } | null) => !i?.name || !((i.sets ?? 0) > 0))) {
      throw new Error('This plan file is damaged.');
    }
  }
  return plan;
}

// A plan from a file, using your exercises where the names match (any
// capitalisation) and creating the others. Returns { plan, created }.
// The plan's name gets " (2)", " (3)"… if you already have one called that.
export function planFromFile(filePlan: FilePlan, exercises: Exercise[], plans: Pick<Plan, 'name'>[] = []) {
  const { findOrCreate, created } = exercisesByName(exercises);
  const idFor = (item: WireExercise) => findOrCreate(item).id;
  const days = filePlan.days.map((d) =>
    createDay(
      d.name,
      tidy(
        d.items.map((i) => ({
          exerciseId: idFor(i),
          sets: Math.min(10, Math.round(i.sets)),
          ...(i.extra ? { extra: true } : {}),
          ...(typeof i.superset === 'string' ? { superset: i.superset.slice(0, 12) } : {}),
        })),
      ),
    ),
  );
  const names = new Set(plans.map((p) => p.name));
  let name = filePlan.name;
  for (let n = 2; names.has(name); n++) name = `${filePlan.name} (${n})`;
  return { plan: createPlan(name, days), created };
}
