// Small builders for the tests: whole, typed objects from just the parts a
// test cares about (the rest filled in plainly). Only the tests use this.

import { DEFAULT_SETTINGS } from './settings.ts';
import type { Entry, Exercise, Partner, Plan, Settings, Workout, WorkoutSet } from './types.ts';

let n = 0;
const nextId = (prefix: string) => `${prefix}${++n}`;

export const aSet = (values: Partial<WorkoutSet> = {}): WorkoutSet => ({
  id: nextId('set'),
  weight: null,
  reps: null,
  time: null,
  rpe: null,
  done: false,
  doneAt: null,
  ...values,
});

export const anEntry = (values: Partial<Entry> & { exerciseId: string }): Entry => ({ id: nextId('entry'), sets: [], ...values });

export const aWorkout = (values: Partial<Workout> = {}): Workout => ({
  id: nextId('workout'),
  startedAt: '2026-10-01T10:00:00.000Z',
  finishedAt: null,
  notes: '',
  entries: [],
  ...values,
});

export const anExercise = (values: Partial<Exercise> & { name: string }): Exercise => ({
  id: nextId('exercise'),
  type: 'weight',
  ...values,
});

export const settingsWith = (values: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...values });

export const aPartner = (values: Partial<Partner> = {}): Partner => ({
  id: nextId('partner'),
  name: 'Tom',
  workout: aWorkout(),
  exercises: [],
  history: [],
  settings: settingsWith(),
  ...values,
});

export const aPlan = (values: Partial<Plan> = {}): Plan => ({
  id: nextId('plan'),
  name: 'Plan',
  templateId: null,
  createdAt: '2026-10-01T10:00:00.000Z',
  days: [],
  ...values,
});
