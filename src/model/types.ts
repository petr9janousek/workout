// The app's data, as stored in the database and in backups. Each file that
// works with a piece explains it in more detail (named next to each type).
// Dates are ISO text ('2026-12-30T18:02:00.000Z'), days 'YYYY-MM-DD'.

import type { HandOver } from './partner.ts';

export type ExerciseType = 'weight' | 'reps' | 'assisted' | 'time';
export type MuscleId = string; // 'chest', 'lats', … (muscles.js)
export type Muscles = Record<MuscleId, number>; // 1 = main, 0.5 = helping (missing = 0)

// exercises.js
export interface Exercise {
  id: string;
  name: string;
  type: ExerciseType;
  muscles?: Muscles; // missing: guessed from the name
  notes?: string; // your own how-to notes
  weightStep?: number | null; // its own weight jump (settings.weightStep otherwise)
  repRange?: RepRangeId | null; // the coach's rep range for a few weeks…
  repRangeUntil?: string | null; // …until then
}

// sets.js: numbers, or null when empty
export interface SetValues {
  weight: number | null;
  reps: number | null;
  time: number | null; // seconds
}
export interface WorkoutSet extends SetValues {
  id: string;
  rpe: number | null;
  done: boolean;
  doneAt: string | null;
  target?: Partial<SetValues>; // the planned values, grey until confirmed
  test?: boolean; // the coach's rep-out set
}

// progression.js: suggestNext()
export type SuggestionKind = 'up' | 'reps' | 'confirm' | 'hold' | 'down' | 'test';
export interface Suggestion {
  kind: SuggestionKind;
  title?: string; // (older versions had none)
  text: string;
  sets?: Partial<WorkoutSet>[]; // today's planned sets (an entry keeps plain copies of the values)
  chosen?: 'same' | null; // "Same as last time" chosen instead (CoachLine)
}

// workouts.js recentSessions(): one exercise in one past workout
export interface Session {
  date: string;
  sets: WorkoutSet[];
}

// workouts.js
export interface Entry {
  id: string;
  exerciseId: string;
  sets: WorkoutSet[];
  suggestion?: Suggestion | null;
  note?: string;
  extra?: boolean; // a healthy extra (extras.js)
  superset?: string; // the same value on two entries next to each other (supersets.js)
  swappedFrom?: string;
  swapKept?: boolean;
}

export type Effort = 'easy' | 'moderate' | 'hard';

export interface Workout {
  id: string;
  startedAt: string;
  finishedAt: string | null; // null while it's running
  notes: string;
  entries: Entry[];
  name?: string;
  planId?: string;
  dayId?: string;
  movesDone?: string[]; // warm-up and stretches ticked (warmup.js)
  movesSkipped?: string[];
  touchedAt?: string; // last change while running
  together?: Together; // shared live with a friend's phone (together.js)
  partners?: Partner[]; // people logged on this phone too (partner.js)
  turn?: Turn | null; // whose turn, when taking turns (partner.js)
  kind?: 'activity'; // an activity instead (Activity)
}

// activities.js: a run, a swim… kept with the workouts
export interface Activity extends Workout {
  kind: 'activity';
  activity: string;
  minutes: number;
  effort: Effort;
  distance: number | null;
  calories: number | null;
  heartRate: number | null;
}

// partner.js
export interface Partner {
  id: string;
  name: string;
  color?: string;
  turns?: boolean; // the same workout, taking turns
  workout: Workout;
  exercises: Exercise[];
  history: Workout[];
  settings: Settings;
}
export interface Turn {
  person: string; // 'me' or a partner's id
  exercise: string; // the exercise name, lowercase
  label: string;
  at: string;
}

// together.js
export interface Together {
  friendId: string;
  messages?: Message[];
  joined?: boolean; // they were here: no training now means they finished
  cheered?: string[];
}
export interface Message {
  id: string;
  at: string;
  e?: string; // an emoji
  text?: string;
  cheer?: boolean;
}
export interface Friend {
  id: string; // the pair id
  name: string;
  pair: string;
  key: string;
  slot: 'a' | 'b';
  linkedAt: string;
  sentName?: string;
  color?: string;
  shareProgress?: boolean;
}

// plans.js
export interface PlanItem {
  exerciseId: string;
  sets: number;
  extra?: boolean;
  superset?: string;
}
export interface PlanDay {
  id: string;
  name: string;
  items: PlanItem[];
}
export interface Plan {
  id: string;
  name: string;
  templateId: string | null;
  createdAt?: string; // older plans may not have it
  days: PlanDay[];
}

// progression.js
export type RepRangeId = 'standard' | 'heavy' | 'light';
export type ProgressionMode = 'double' | 'linear';

// bodyWeight.js
export interface BodyWeight {
  date: string; // 'YYYY-MM-DD'
  weight: number;
}

// settings.js: DEFAULT_SETTINGS explains each
export interface Settings {
  trackRpe: boolean;
  weightStep: 'auto' | number;
  progression: ProgressionMode | 'rpe';
  repRange: RepRangeId;
  coach: boolean;
  coachTests: { exerciseId: string; at: string }[];
  coachDismissed: { id: string; until: string }[];
  rpeOffset: number;
  lastBackup: string | null;
  installHintHidden: string | null;
  backupReminderHidden: string | null;
  autoBackup: string | null;
  autoBackupAt: string | null;
  activePlanId: string | null;
  weeklyGoal: number | null;
  body: 'female' | 'male' | null;
  restSeconds: number | null;
  trackBodyWeight: boolean;
  bodyWeights: BodyWeight[];
  keepAwake: boolean;
  setupDone: boolean;
  planExtras: boolean;
  healthyExtras: boolean;
  name: string;
  outbox: { id: string; workoutId: string | null; data: HandOver }[]; // partners' workouts waiting to be handed over
  linkedFriends: Friend[];
  togetherWith: string | null;
  autoFinished: { workoutId: string | null; name: string; at: string } | null;
  warmUp: boolean;
  stretching: 'off' | 'quick' | 'thorough';
  toursSeen: string[];
  photoCamera: 'user' | 'environment';
  photoTimer: number;
}
export type SettingKey = keyof Settings;

// together.js progressStats(): what a friend sees of your training
export interface ProgressStats {
  v: 1;
  week: { days: number; goal: number };
  streak: number;
  best?: number | null;
  activeDays30: number;
  activeMinutes: number;
  records30: number;
  strength: number | null;
  days?: Record<string, 'g' | 'a' | 'b'>; // gym, another activity, both
  muscles?: Muscles;
  body?: Settings['body'];
}

// Everything in the database (db.js), and in a backup (backup.js).
// A setting as the database and backups store it.
export interface SettingRow {
  key: string;
  value: unknown;
}

export interface AppData {
  exercises: Exercise[];
  workouts: Workout[];
  plans: Plan[];
  settings: Settings;
}

// photos.js
export interface PhotoAdjust {
  tilt?: number;
  light?: number;
  warmth?: number;
}
export interface Photo {
  id: string;
  takenAt: string;
  image: Blob;
  adjust?: PhotoAdjust;
}

// Exercises by id: the shape most functions get them in (indexById).
export type ExercisesById = Map<string, Exercise>;
