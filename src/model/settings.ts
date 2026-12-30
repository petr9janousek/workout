// App settings and their defaults.
// Saved in the database as separate { key, value } records.

import { isBigLift } from './exercises.ts';
import type { Exercise, SettingKey, Settings } from './types.ts';

export const DEFAULT_SETTINGS: Settings = {
  trackRpe: true, // show the RPE column when logging
  weightStep: 'auto', // how much heavier a "try heavier" suggestion is: 'auto' or a number, see weightStepFor()
  progression: 'double', // suggestion style: 'double' | 'linear', see PROGRESSION_MODES in progression.ts
  repRange: 'standard', // reps to aim for: 'standard' | 'heavy' | 'light', see REP_RANGES in progression.ts
  coach: true, // the Coach in Progress (coach.ts): its recommendations and tests; off hides it
  coachTests: [], // tests the coach planned: [{ exerciseId, at }], see testPlanned() in progression.ts
  coachDismissed: [], // coach tips put off ("Not now"): [{ id, until }]
  rpeOffset: 0, // reps you tend to have left beyond what your RPE says, from the coach's tests (applied to levels)
  lastBackup: null, // when a backup was last saved (ISO date text)
  installHintHidden: null, // when "Install the app" on Home was put off (DataSafety)
  backupReminderHidden: null, // when "Save a backup" on Home was put off (DataSafety)
  autoBackup: null, // automatic backup on: its recovery code (data/vault.ts, useAutoBackup)
  autoBackupAt: null, // when the last automatic backup was saved (ISO date text)
  activePlanId: null, // the plan shown on the start screen, see plans.ts
  weeklyGoal: null, // training days a week to aim for; null = from the plan (see calendar.ts)
  body: null, // 'female' | 'male' | null: the body drawing and recommended plans
  restSeconds: null, // rest between sets to aim for; null = automatic (by exercise), see restTarget()
  trackBodyWeight: true, // show the body weight card in Progress
  bodyWeights: [], // [{ date: 'YYYY-MM-DD', weight }], see bodyWeight.ts
  keepAwake: true, // keep the screen on during a workout
  setupDone: false, // the welcome steps were finished or skipped
  planExtras: true, // add the healthy extras when choosing a ready-made plan (extras.ts)
  healthyExtras: true, // do a plan day's healthy extras (the checkbox on Home); off: plan days start without them
  name: '', // your first name, shown to a training partner (partner.ts)
  outbox: [], // partners' finished workouts waiting to be handed over: [{ id, workoutId, data }]
  linkedFriends: [], // friends linked for training together on two phones (together.ts)
  togetherWith: null, // the friend Train together is for: the one picked last (an id from linkedFriends)
  autoFinished: null, // a forgotten workout the app finished by itself, for a note on Home: { workoutId, name, at } (useForgottenWorkout)
  warmUp: true, // the warm-up checklist at the start of a workout (warmup.ts)
  stretching: 'off', // stretches at the end: 'off' | 'quick' | 'thorough' (warmup.ts)
  toursSeen: [], // walkthroughs already shown: 'home', 'workout', 'progress' (Tour.tsx)
  photoCamera: 'user', // progress photos: 'user' (front camera) | 'environment' (back)
  photoTimer: 10, // progress photos: seconds before the photo is taken, 0 = none
};

export const WEIGHT_STEPS: Settings['weightStep'][] = ['auto', 1, 1.25, 2.5, 5];
export const REST_OPTIONS: Settings['restSeconds'][] = [null, 60, 90, 120, 180];

// Rest between sets, in seconds: your own choice, or automatic.
// Automatic: 2:00 after big lifts, 1:30 after everything else. Resting at
// least a minute or so helps muscles grow, with little extra gain past ~90 s;
// heavy multi-muscle lifts give more reps in the next set after a longer rest.
// Without an exercise (e.g. estimating how long a session takes): 1:45, the
// middle of the two.
export function restTarget(settings: Pick<Settings, 'restSeconds'>, exercise?: Pick<Exercise, 'name'> | null) {
  if (settings.restSeconds) return settings.restSeconds;
  if (!exercise) return 105;
  return isBigLift(exercise) ? 120 : 90;
}

// How much heavier (or lighter) a suggestion is, for a set at `weight`.
// A fixed step, or 'auto': a jump that suits the weight. +2.5 kg is a 4% jump
// on a 60 kg squat but 60% on 4 kg dumbbells, so light lifts get small jumps,
// matching what gyms have (light dumbbells go up by 1 kg, heavier by 2 kg,
// barbells by 2.5 kg plates). Edit the tables to taste: [below this weight, jump]
const AUTO_STEPS: [below: number, jump: number][] = [[10, 1], [25, 2], [80, 2.5], [Infinity, 5]];
// Assisted exercises use the size of the assistance (−20 kg → ±2).
export function weightStepFor(weight: number | null | undefined, { weightStep = 'auto' }: { weightStep?: Settings['weightStep'] } = {}): number {
  if (typeof weightStep === 'number') return weightStep;
  const w = Math.abs(weight || 0);
  return (AUTO_STEPS.find(([below]) => w < below) ?? AUTO_STEPS[AUTO_STEPS.length - 1])[1];
}

// Settings for one exercise: its own weight jump (set in the exercise library)
// wins over the general one.
export const settingsFor = <S extends Pick<Settings, 'weightStep'>>(settings: S, exercise: Pick<Exercise, 'weightStep'> | null | undefined): S =>
  exercise?.weightStep ? { ...settings, weightStep: exercise.weightStep } : settings;

// [{ key, value }, …] from the database → { trackRpe: true, … } with defaults filled in.
export function settingsFromList(list: { key: string; value: unknown }[] = []): Settings {
  const settings: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const { key, value } of list) {
    if (!(key in DEFAULT_SETTINGS)) continue;
    // A list stays a list: a value of another shape under the same name
    // (from another version of the app) is ignored rather than breaking it.
    if (Array.isArray(DEFAULT_SETTINGS[key as SettingKey]) && !Array.isArray(value)) continue;
    settings[key] = value;
  }
  // The "By RPE" style became part of "Reps, then weight" (which uses RPE when logged).
  if (settings.progression === 'rpe') settings.progression = 'double';
  return settings as unknown as Settings;
}

export const settingsToList = (settings: Partial<Settings>) => Object.entries(settings).map(([key, value]) => ({ key, value }));
