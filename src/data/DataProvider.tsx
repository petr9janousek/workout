// The app's data store: loads everything from the database once, keeps it in
// memory, and saves every change. Any component can use it with useData():
//
//   const { workouts, settings, actions } = useData();
//   actions.saveWorkout(workout);
//
// Changes show on screen immediately and are written to the database in the
// background. If a write fails, `saveError` is set and App shows a banner.

import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Dispatch, ReactNode, RefObject, SetStateAction } from 'react';
import * as db from './db.ts';
import { migrate, needsMigration } from './migrations.ts';
import { createExercise, exercisesByName, indexById, starterExercises } from '../model/exercises.ts';
import { activeWorkout } from '../model/workouts.ts';
import { planWorkout } from '../model/progression.ts';
import { createPlan, createDay, planFromTemplate, startPlanDay } from '../model/plans.ts';
import { settingsFromList } from '../model/settings.ts';
import { withExtras } from '../model/extras.ts';
import { planFromFile } from '../model/planFile.ts';
import { importHandOver } from '../model/partner.ts';
import { friendExercises } from '../model/together.ts';
import { sampleData } from './sampleData.ts';
import { countEvent } from '../analytics.ts';
import type { MigratedData } from './migrations.ts';
import type { PlanTemplate } from '../model/planTemplates.ts';
import type { FilePlan } from '../model/planFile.ts';
import type { HandOver } from '../model/partner.ts';
import type { Training } from '../model/together.ts';
import type { AppData, Exercise, ExercisesById, ExerciseType, Plan, PlanDay, SettingKey, Settings, Workout } from '../model/types.ts';

export type Actions = ReturnType<typeof makeActions>;
// What useData() gives.
export interface Data extends AppData {
  exercisesById: ExercisesById;
  activeWorkout: Workout | null;
  activePlan: Plan | null;
  actions: Actions;
  saveError: string | null;
}

const DataContext = createContext<Data | null>(null);

export function useData(): Data {
  const data = useContext(DataContext);
  if (!data) throw new Error('useData() must be used inside <DataProvider>');
  return data;
}

// The same data with some parts swapped, for everything inside it. The
// workout screen uses it to show a training partner's part with her own
// exercises, history and settings, so the same components work for both.
export function DataOverride({ changes, children }: { changes: Partial<Data>; children: ReactNode }) {
  const data = useData();
  return <DataContext.Provider value={{ ...data, ...changes }}>{children}</DataContext.Provider>;
}

// Count a first launch only once, even if loading runs twice (React's
// development mode does that on purpose).
let countedFirstOpen = false;

// Read from the database, bring old data up to date, add the starter exercises
// on first launch.
async function loadFromDb(): Promise<AppData> {
  let data: MigratedData = await db.loadAll();
  if (needsMigration(data)) {
    data = migrate(data);
    await db.replaceAll(data);
  }
  if (data.exercises.length === 0) {
    // First launch on this phone.
    data.exercises = starterExercises();
    await Promise.all(data.exercises.map((e) => db.put('exercises', e)));
    if (!countedFirstOpen) countEvent('first-open', 'New user (first launch)');
    countedFirstOpen = true;
  }
  return {
    exercises: data.exercises,
    workouts: data.workouts,
    plans: data.plans,
    settings: settingsFromList(data.settings),
  };
}

// Update one list in memory: replace the item with the same id, or add it.
const upsert = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, show] = useState<AppData | null>(null); // null while loading
  const [saveError, setSaveError] = useState<string | null>(null);
  // The newest data, for the actions: changed together with what's shown, so
  // an action always starts from the one before it, even two in one tap.
  const latest = useRef<AppData | null>(null);
  const actions = useMemo(() => makeActions(latest, show, setSaveError), []);

  useEffect(() => {
    actions.reload().catch((err: Error) => window.showStartupError?.(err));
  }, [actions]);

  // Values worked out from the data, recalculated only when it changes.
  const exercises = state?.exercises;
  const workouts = state?.workouts;
  const exercisesById = useMemo(() => (exercises ? indexById(exercises) : new Map<string, Exercise>()), [exercises]);
  const current = useMemo(() => (workouts ? activeWorkout(workouts) : null), [workouts]);

  if (!state) return <div className="loading">Loading…</div>;

  const activePlan = state.plans.find((p) => p.id === state.settings.activePlanId) || null;
  const value: Data = { ...state, exercisesById, activeWorkout: current, activePlan, actions, saveError };
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

// Everything that changes the data, made once (the same object for the
// whole visit). Each reads the newest data (latest.current), changes it in
// memory and on screen at once, and writes to the database in the background.
function makeActions(latest: RefObject<AppData | null>, show: (data: AppData) => void, setSaveError: Dispatch<SetStateAction<string | null>>) {
  // (Actions run only once the data has loaded: nothing to act on before.)
  const get = () => latest.current!;
  const setState = (change: AppData | ((old: AppData) => AppData)) => {
    latest.current = typeof change === 'function' ? change(get()) : change;
    show(latest.current);
  };
  const reload = () => loadFromDb().then(setState);

  // Write in the background; report failures instead of losing them silently.
  const save = (promise: Promise<unknown>) => promise.catch((err: Error) => setSaveError(err.message || String(err)));

  // Exercises created along the way (for a plan, a friend's workout…): into
  // the list and the database.
  function addExercises(created: Exercise[]) {
    if (!created.length) return;
    setState((s) => ({ ...s, exercises: [...s.exercises, ...created] }));
    created.forEach((e) => save(db.put('exercises', e)));
  }

  const actions = {
    reload,
    // A running workout notes when it last changed (touchedAt, workouts.js).
    saveWorkout(workout: Workout) {
      if (!workout.finishedAt) workout = { ...workout, touchedAt: new Date().toISOString() };
      setState((s) => ({ ...s, workouts: upsert(s.workouts, workout) }));
      save(db.put('workouts', workout));
    },
    deleteWorkout(id: string) {
      setState((s) => ({ ...s, workouts: s.workouts.filter((w) => w.id !== id) }));
      save(db.remove('workouts', id));
    },
    // Start a new workout, optionally repeating the exercises of `template`.
    startWorkout(template: Parameters<typeof planWorkout>[0] = null, more: Partial<Workout> = {}) {
      const workout: Workout = { ...planWorkout(template, indexById(get().exercises), get()), ...more };
      actions.saveWorkout(workout);
      return workout;
    },
    addExercise(name: string, type?: ExerciseType) {
      const exercise = createExercise(name, type);
      setState((s) => ({ ...s, exercises: [...s.exercises, exercise] }));
      save(db.put('exercises', exercise));
      return exercise;
    },
    // Start the given day of a plan as today's workout.
    // more: anything else to put on the workout (e.g. together, see together.js).
    startPlanDay(plan: Plan, day: PlanDay, more: Partial<Workout> = {}) {
      const workout: Workout = { ...startPlanDay(plan, day, indexById(get().exercises), get()), ...more };
      actions.saveWorkout(workout);
      return workout;
    },
    // Start a friend's workout (together.js): their exercises, found by name
    // in yours or added, with your own weights and suggestions.
    startFriendWorkout(training: Training, more: Partial<Workout> = {}) {
      const names = exercisesByName(get().exercises);
      const entries = friendExercises(training).map(({ name, type }) => ({ exerciseId: names.findOrCreate({ name, type }).id }));
      addExercises(names.created);
      const all = indexById(get().exercises); // the new ones are in by now
      const workout: Workout = { ...planWorkout({ name: training.workout.name, entries }, all, get()), ...more };
      actions.saveWorkout(workout);
      return workout;
    },
    // changes: any of { name, type, muscles }. muscles: undefined = back to automatic.
    updateExercise(id: string, changes: Partial<Exercise>) {
      const exercise = { ...get().exercises.find((e) => e.id === id)!, ...changes };
      if (exercise.muscles === undefined) delete exercise.muscles;
      setState((s) => ({ ...s, exercises: upsert(s.exercises, exercise) }));
      save(db.put('exercises', exercise));
    },
    deleteExercise(id: string) {
      setState((s) => ({ ...s, exercises: s.exercises.filter((e) => e.id !== id) }));
      save(db.remove('exercises', id));
    },
    savePlan(plan: Plan) {
      setState((s) => ({ ...s, plans: upsert(s.plans, plan) }));
      save(db.put('plans', plan));
    },
    deletePlan(id: string) {
      setState((s) => ({ ...s, plans: s.plans.filter((p) => p.id !== id) }));
      save(db.remove('plans', id));
      if (get().settings.activePlanId === id) actions.setSetting('activePlanId', null);
    },
    // A new plan with empty days, made the active plan. Returns it.
    newPlan(name: string, dayNames: string[]) {
      const plan = createPlan(name, dayNames.map((n) => createDay(n)));
      actions.savePlan(plan);
      actions.setSetting('activePlanId', plan.id);
      return plan;
    },
    // A new plan from a template (planTemplates.js), made the active plan.
    // Exercises the template needs are found by name, or created.
    // With extras: the healthy extras (extras.js) are added to every day.
    newPlanFromTemplate(template: PlanTemplate, { extras = false } = {}) {
      if (extras) template = withExtras(template);
      const names = exercisesByName(get().exercises);
      const plan = planFromTemplate(template, (name) => names.findOrCreate({ name }).id);
      addExercises(names.created);
      actions.savePlan(plan);
      actions.setSetting('activePlanId', plan.id);
      return plan;
    },
    // A plan from a plan file (planFile.js). Not made active. Returns it.
    importPlan(filePlan: FilePlan) {
      const { plan, created } = planFromFile(filePlan, get().exercises, get().plans);
      addExercises(created);
      actions.savePlan(plan);
      return plan;
    },
    // A workout handed over from a training partner's phone (partner.js).
    // Returns it; throws an Error with a message if it can't be added.
    importWorkout(data: HandOver) {
      const { workout, created } = importHandOver(data, get().exercises, get().workouts, get().plans);
      addExercises(created);
      actions.saveWorkout(workout);
      return workout;
    },
    setSetting<K extends SettingKey>(key: K, value: Settings[K]) {
      setState((s) => ({ ...s, settings: { ...s.settings, [key]: value } }));
      save(db.put('settings', { key, value }));
    },
    // Replace everything with a backup (already checked by readBackup()).
    async restore(data: MigratedData) {
      await db.replaceAll(data);
      await reload();
    },
    // For testing (Settings → For testing): replace everything with sample
    // data, or delete everything and start like a new install.
    async loadSampleData() {
      await db.replaceAll(sampleData({ body: get().settings.body, name: get().settings.name }));
      await reload();
    },
    async resetApp() {
      countedFirstOpen = true; // a reset is not a new user for the visit counts
      await db.replaceAll({});
      await reload();
    },
    dismissSaveError: () => setSaveError(null),
  };
  return actions;
}
