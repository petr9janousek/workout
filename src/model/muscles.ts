// Which muscles each exercise works, and how much each muscle was trained.
//
// Every exercise has muscles with a weight:
//   1   = primary (the muscle doing most of the work, e.g. chest in bench press)
//   0.5 = secondary (helping, e.g. triceps in bench press)
// A done set then counts 1 set for primary muscles and ½ set for secondary
// ones. This "fractional" counting is how training research counts volume.

import { isDoneSet } from './sets.ts';
import { typeOf } from './exercises.ts';
import { mainName } from './names.ts';
import { DAY } from './calendar.ts';
import type { Exercise, ExercisesById, MuscleId, Muscles, Workout } from './types.ts';

export const MUSCLES = [
  { id: 'chest', label: 'Chest' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'rearDelts', label: 'Rear shoulders' },
  { id: 'biceps', label: 'Biceps' },
  { id: 'triceps', label: 'Triceps' },
  { id: 'forearms', label: 'Forearms' },
  { id: 'traps', label: 'Traps' },
  { id: 'lats', label: 'Lats / back' },
  { id: 'lowerBack', label: 'Lower back' },
  { id: 'abs', label: 'Abs' },
  { id: 'obliques', label: 'Obliques' },
  { id: 'glutes', label: 'Glutes' },
  { id: 'quads', label: 'Quads' },
  { id: 'hamstrings', label: 'Hamstrings' },
  { id: 'adductors', label: 'Inner thighs' },
  { id: 'calves', label: 'Calves' },
];

export const muscleLabel = (id: MuscleId) => MUSCLES.find((m) => m.id === id)?.label || id;

// Rules for guessing muscles from an exercise's name. The first rule that
// matches wins, so the more specific names come first ("leg curl" before "curl").
const RULES: [RegExp, Muscles][] = [
  [/leg curl|hamstring curl|nordic/, { hamstrings: 1 }],
  [/wrist/, { forearms: 1 }],
  [/reverse curl/, { forearms: 1, biceps: 0.5 }],
  [/triceps kickback/, { triceps: 1 }],
  [/dumbbell pullover/, { lats: 1, chest: 0.5 }],
  [/straight-?arm|pullover/, { lats: 1 }],
  [/swing/, { glutes: 1, hamstrings: 1, lowerBack: 0.5 }],
  [/superman/, { lowerBack: 1, glutes: 0.5 }],
  [/pull-?through/, { glutes: 1, hamstrings: 0.5 }],
  [/pull-?apart|external rotation/, { rearDelts: 1, traps: 0.5 }],
  [/bird ?dog/, { lowerBack: 1, abs: 0.5, glutes: 0.5 }],
  [/pinch/, { forearms: 1 }],
  [/leg extension/, { quads: 1 }],
  [/side plank|russian twist|wood ?chop|oblique|pallof/, { obliques: 1, abs: 0.5 }],
  [/plank|crunch|sit-?up|(leg|knee) raise|hollow|ab wheel|\babs?\b|dead bug|climber/, { abs: 1, obliques: 0.5 }],
  [/romanian|\brdl\b|stiff/, { hamstrings: 1, glutes: 1, lowerBack: 0.5 }],
  [/sumo/, { glutes: 1, hamstrings: 1, quads: 0.5, adductors: 0.5, lowerBack: 0.5 }],
  [/deadlift/, { glutes: 1, hamstrings: 1, lowerBack: 1, quads: 0.5, traps: 0.5, forearms: 0.5 }],
  [/hip thrust|glute bridge|kickback|donkey/, { glutes: 1, hamstrings: 0.5 }],
  [/back extension|hyperextension|good morning/, { lowerBack: 1, glutes: 0.5, hamstrings: 0.5 }],
  [/lunge|split squat|step-?up/, { quads: 1, glutes: 1, adductors: 0.5 }],
  [/calf/, { calves: 1 }],
  [/leg press|hack/, { quads: 1, glutes: 0.5, adductors: 0.5 }],
  [/wall sit/, { quads: 1, glutes: 0.5 }],
  [/squat/, { quads: 1, glutes: 1, adductors: 0.5, lowerBack: 0.5 }],
  [/adduct/, { adductors: 1 }],
  [/abduct|clam/, { glutes: 1 }],
  [/dip/, { triceps: 1, chest: 0.5, shoulders: 0.5 }],
  [/face pull|rear delt|rear lateral|reverse (fly|flye|pec|machine)/, { rearDelts: 1, traps: 0.5 }],
  [/close-?grip (bench|push)|diamond/, { triceps: 1, chest: 0.5, shoulders: 0.5 }],
  [/fly|flye|pec deck|crossover/, { chest: 1, shoulders: 0.5 }],
  [/incline.*curl/, { biceps: 1, forearms: 0.5 }],
  [/incline.*row/, { lats: 1, traps: 0.5, rearDelts: 0.5, biceps: 0.5 }],
  [/incline/, { chest: 1, shoulders: 0.5, triceps: 0.5 }],
  [/bench|chest press|push-?up/, { chest: 1, triceps: 0.5, shoulders: 0.5 }],
  [/lateral raise|side raise|upright row/, { shoulders: 1, traps: 0.5 }],
  [/overhead press|shoulder press|military|arnold|\bohp\b/, { shoulders: 1, triceps: 0.5 }],
  [/front raise/, { shoulders: 1 }],
  [/shrug/, { traps: 1, forearms: 0.5 }],
  [/chin-?up/, { lats: 1, biceps: 1, rearDelts: 0.5 }],
  [/pull-?up|pulldown|pull-?down/, { lats: 1, biceps: 0.5, rearDelts: 0.5 }],
  [/row/, { lats: 1, traps: 0.5, rearDelts: 0.5, biceps: 0.5 }],
  [/triceps|pushdown|push-?down|skull|close-?grip|extension/, { triceps: 1 }],
  [/curl/, { biceps: 1, forearms: 0.5 }],
  [/hang|farmer|carry|wrist|grip/, { forearms: 1, lats: 0.5 }],
];

export function guessMuscles(name: string | null | undefined = ''): Muscles {
  if (!name) return {};
  const n = mainName(name).toLowerCase();
  for (const [pattern, muscles] of RULES) if (pattern.test(n)) return { ...muscles };
  return {};
}

// An exercise's muscles: the ones you set in Settings, or a guess from the name.
export const musclesOf = (exercise: { name?: string; muscles?: Muscles } | null | undefined): Muscles => exercise?.muscles || guessMuscles(exercise?.name);

// Muscle names by role: { main: ['Chest'], helping: ['Triceps', 'Front shoulders'] }
export function musclesByRole(muscles: Muscles) {
  const named = (weight: number) => MUSCLES.filter((m) => muscles[m.id] === weight).map((m) => m.label);
  return { main: named(1), helping: named(0.5) };
}

// "Chest + Triceps, Front shoulders": the main muscles, then + the helping ones.
export function muscleLine(muscles: Muscles) {
  const { main, helping } = musclesByRole(muscles);
  return [main.join(', '), helping.join(', ')].filter(Boolean).join(' + ');
}

// Change one muscle: off → ½ (helping) → 1 (main) → off. Returns new muscles.
export function cycleMuscle(muscles: Muscles, muscle: MuscleId): Muscles {
  const next = { ...muscles };
  const weight = ({ 0: 0.5, 0.5: 1, 1: 0 } as Record<number, number>)[next[muscle] || 0];
  if (weight) next[muscle] = weight;
  else delete next[muscle];
  return next;
}

// Add up muscle sets: [{ exerciseId, sets: 3 }, …] → { chest: 3, triceps: 1.5, … }
// exercisesById: a Map from indexById() in exercises.ts
export function muscleSets(items: { exerciseId: string; sets: number }[], exercisesById: ExercisesById): Muscles {
  const load: Muscles = {};
  for (const { exerciseId, sets } of items) {
    for (const [m, weight] of Object.entries(musclesOf(exercisesById.get(exerciseId)))) {
      load[m] = (load[m] || 0) + sets * weight;
    }
  }
  return load;
}

// Sets per muscle in one workout (done sets only).
export const workoutMuscleSets = (workout: Workout, exercisesById: ExercisesById) =>
  muscleSets(workout.entries.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.filter(isDoneSet).length })), exercisesById);

// Sets per muscle a workout has planned, ticked or not, leaving out the
// healthy extras (for picking its warm-up and stretches, see warmup.ts).
export const plannedMuscleSets = (workout: Workout, exercisesById: ExercisesById) =>
  muscleSets(workout.entries.filter((e) => !e.extra).map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.length })), exercisesById);

// Sets per muscle over the last `days` days, including a workout in progress.
export function recentMuscleSets(workouts: Workout[], exercisesById: ExercisesById, days = 7, now = Date.now()) {
  const since = new Date(now - days * DAY).toISOString();
  return addLoads(workouts.filter((w) => w.startedAt >= since).map((w) => workoutMuscleSets(w, exercisesById)));
}

// { chest: 3 } + { chest: 2, biceps: 1 } → { chest: 5, biceps: 1 }
export function addLoads(loads: Muscles[]): Muscles {
  const total: Muscles = {};
  for (const load of loads) for (const [m, sets] of Object.entries(load)) total[m] = (total[m] || 0) + sets;
  return total;
}

// How red a muscle gets. Levels 0–4 by number of sets.
// One workout: ~8 sets for a muscle is a full session, so that's the reddest.
// One week: research finds growth keeps improving up to roughly 10–20 sets
// per muscle per week, with smaller gains towards the top of that range.
export const SCALES = {
  workout: [1, 3, 5, 8],
  week: [3, 6, 10, 15],
};

export function level(sets: number | undefined, scale: keyof typeof SCALES) {
  if (!sets) return 0;
  const steps = SCALES[scale];
  let lvl = 1;
  for (let i = 1; i < steps.length; i++) if (sets >= steps[i]) lvl = i + 1;
  return lvl;
}


// Exercises that can stand in for `exercise` (e.g. when its machine is taken):
// they must work at least one of its main muscles as a main muscle, and come
// most similar first (how much of the muscle work they share), with the same
// way of logging as a tie-breaker. `exclude`: ids to leave out.
export function similarExercises(exercise: Partial<Exercise> & { name: string }, exercises: Exercise[], exclude = new Set<string>()) {
  const target = musclesOf(exercise);
  const mains = Object.keys(target).filter((m) => target[m] === 1);
  const sum = (load: Muscles) => Object.values(load).reduce((a, b) => a + b, 0);
  const score = (other: Exercise) => {
    const load = musclesOf(other);
    const shared = Object.entries(target).reduce((s, [m, w]) => s + Math.min(w, load[m] || 0), 0);
    return shared / (sum(target) + sum(load) - shared) + (typeOf(other) === typeOf(exercise) ? 0.05 : 0);
  };
  return exercises
    .filter((e) => e.id !== exercise.id && !exclude.has(e.id) && mains.some((m) => musclesOf(e)[m] === 1))
    .map((e) => ({ e, s: score(e) }))
    .sort((a, b) => b.s - a.s || a.e.name.localeCompare(b.e.name))
    .map(({ e }) => e);
}
