// The coach: recommendations from your plan and your training, shown in the
// Coach switch of Progress (CoachView). It only reads: nothing changes until you tap
// Apply on a tip, and a tip can be put off ("Not now", 4 weeks).
//
// coachReport(data) → { tips, planned, results, goingWell, plan }
//   tips (most useful first), each { id, kind, title, text, apply: { label, change } }:
//     'stuck'  an exercise in your plan hasn't improved over its last 4
//              sessions (3+ weeks) → 4 weeks at another rep range, then back:
//              a change of reps often gets it moving again
//     'volume' a main muscle gets too few or too many sets a week in your plan,
//              by the targets the ready-made plans are built on (planTemplates.js)
//              → a set more on its exercises (or one added), or a set less
//     'rpe'    your tests show more (or fewer) reps left than your RPE said
//              → count that in when reading RPE (settings.rpeOffset)
//     'test'   an exercise in your plan with no test for 8 weeks (a main
//              lift, a bodyweight exercise or a hold) → a rep-out set (or the
//              longest hold), once, as the last set of its next workout
//              (testPlanned in progression.js); one test waits at a time
//   change: { plan } | { exercise: { id, changes } } | { setting: { key, value } }
//   planned:   tests waiting and the coach's changes still running: [{ id, text, undo: { label, change } }]
//   results:   what tests showed, newest first: [{ exerciseId, name, type, date, set, level, change, gap }]
//   goingWell: the most improved exercises over the last 8 weeks: [{ name, change, since }]
//
// The volume and test tips need an active plan; stuck, results and going well
// need a few weeks of training, so a new user sees little at first.

import { MAIN_MUSCLES, PLAN_TEMPLATES, targetRange } from './planTemplates.ts';
import { planMuscleSets, updateDay, addItem, setItemSets } from './plans.ts';
import { musclesOf, muscleLabel } from './muscles.ts';
import { finishedWorkouts, recentSessions } from './workouts.ts';
import { isBigLift, typeOf } from './exercises.ts';
import { REP_RANGES, repRangeIdFor, summarize, setLevel, testPlanned } from './progression.ts';
import { val, isDoneSet } from './sets.ts';
import { shortWhen, formatSets, plural } from './format.ts';
import { DAY } from './calendar.ts';
import type { Summary } from './progression.ts';
import type { Exercise, ExercisesById, ExerciseType, Plan, PlanDay, PlanItem, SetValues, SettingKey, Settings, Workout } from './types.ts';

// What Apply (or Undo) does: a new plan, an exercise changed, or a setting.
export interface CoachChange {
  plan?: Plan;
  exercise?: { id: string; changes: Partial<Exercise> };
  setting?: { [K in SettingKey]: { key: K; value: Settings[K] } }[SettingKey];
}
export interface CoachTip {
  id: string;
  kind: 'stuck' | 'volume' | 'rpe' | 'test';
  title: string;
  text: string;
  apply: { label: string; change: CoachChange };
}
export interface CoachPlanned {
  id: string;
  text: string;
  undo: { label: string; change: CoachChange };
}
export interface TestResult {
  exerciseId: string;
  name: string;
  type: ExerciseType;
  date: string;
  set: SetValues;
  level: number;
  gap: number | null;
  change?: number | null;
}
export type CoachReport = ReturnType<typeof coachReport>;
type Sessions = (Summary & { date: string })[];
type HistoryOf = (exercise: Exercise) => Sessions;
type PendingTest = Settings['coachTests'][number];
// A plan item where a muscle is a main one (volume tips).
type MuscleItem = { day: PlanDay; index: number; item: PlanItem; exercise: Exercise };

const WEEK = 7 * DAY;
const PUT_OFF = 4 * WEEK; // "Not now" hides a tip this long
const RECENT = 8 * WEEK; // history the coach looks at
const TEST_EVERY = 8 * WEEK;
const NEW_RANGE_FOR = 4 * WEEK;
const MOST_SETS = 5; // a plan exercise never gets more sets than this

const iso = (ms: number) => new Date(ms).toISOString();
const sets = (n: number) => `${formatSets(n)} ${plural(n, 'set')}`;

export function coachReport({
  workouts,
  plans,
  exercises,
  exercisesById,
  settings,
  now = Date.now(),
}: {
  workouts: Workout[];
  plans: Plan[];
  exercises: Exercise[];
  exercisesById: ExercisesById;
  settings: Settings;
  now?: number;
}) {
  const plan = plans.find((p) => p.id === settings.activePlanId) || null;
  const offset = settings.rpeOffset || 0;
  const planExercises = plan
    ? [...new Set(plan.days.flatMap((d) => d.items.filter((i) => !i.extra).map((i) => i.exerciseId)))]
        .map((id) => exercisesById.get(id))
        .filter((e): e is Exercise => Boolean(e))
    : [];
  const historyOf: HistoryOf = (exercise) =>
    recentSessions(workouts, exercise.id, null, 12)
      .filter((s) => now - Date.parse(s.date) <= RECENT)
      .map((s) => ({ date: s.date, ...summarize(s.sets, 'weight', offset) }));
  const results = testResults(workouts, exercisesById);
  const pendingTests = (settings.coachTests || []).filter((t) => testPlanned(settings, workouts, t.exerciseId));

  const dismissed = new Set((settings.coachDismissed || []).filter((d) => Date.parse(d.until) > now).map((d) => d.id));
  const tips: CoachTip[] = [
    ...stuckTips(planExercises, historyOf, settings, now),
    ...(plan ? volumeTips(plan, exercises, exercisesById, workouts) : []),
    ...rpeTip(results, settings),
    ...(plan && !pendingTests.length ? testTip(planExercises, historyOf, results, pendingTests, now) : []),
  ].filter((t) => !dismissed.has(t.id));

  return {
    plan,
    tips,
    planned: planned(exercises, exercisesById, pendingTests, settings, now),
    results: results.slice(0, 5),
    goingWell: goingWell(exercises, historyOf),
  };
}

// "Not now": the change that hides a tip for 4 weeks.
export function putOff(settings: Settings, tipId: string, now = Date.now()): CoachChange {
  const kept = (settings.coachDismissed || []).filter((d) => Date.parse(d.until) > now && d.id !== tipId);
  return { setting: { key: 'coachDismissed', value: [...kept, { id: tipId, until: iso(now + PUT_OFF) }] } };
}

// ---- Stuck: 4 sessions over 3+ weeks without a better level ------------------

function stuckTips(planExercises: Exercise[], historyOf: HistoryOf, settings: Settings, now: number) {
  const tips: CoachTip[] = [];
  for (const exercise of planExercises) {
    if (typeOf(exercise) !== 'weight' || repRangeIdFor(exercise, {}, now)) continue; // already on the coach's range
    const h = historyOf(exercise);
    if (h.length < 4 || Date.parse(h[0].date) - Date.parse(h[3].date) < 3 * WEEK) continue;
    if (Math.max(h[0].level ?? 0, h[1].level ?? 0) > Math.max(h[2].level ?? 0, h[3].level ?? 0) * 1.01) continue;
    const current = REP_RANGES.find((r) => r.id === settings.repRange) || REP_RANGES[0];
    const next = REP_RANGES.find((r) => r.id === (current.id === 'standard' ? 'heavy' : 'standard'))!;
    const [lo, hi] = isBigLift(exercise) ? next.big : next.other;
    const [clo, chi] = isBigLift(exercise) ? current.big : current.other;
    tips.push({
      id: `stuck:${exercise.id}`,
      kind: 'stuck',
      title: `${exercise.name}: ${lo}–${hi} reps for 4 weeks`,
      text: `No progress over your last 4 sessions (since ${shortWhen(h[3].date)}). A change of reps often gets it moving again: 4 weeks of ${lo}–${hi} (${lo < clo ? 'heavier' : 'lighter'}), then back to ${clo}–${chi} by itself.`,
      apply: { label: `4 weeks at ${lo}–${hi}`, change: { exercise: { id: exercise.id, changes: { repRange: next.id, repRangeUntil: iso(now + NEW_RANGE_FOR) } } } },
    });
  }
  return tips;
}

// ---- Volume: sets a week per main muscle in the plan ---------------------------

// The weekly sets to aim for: the plan's own targets when it's a ready-made
// one, else 8 to 20 (growth keeps improving towards ~20, with smaller gains).
function targetFor(plan: Plan, muscle: string): { range: [number, number]; over: number } {
  const template = PLAN_TEMPLATES.find((t) => t.id === plan.templateId);
  return template ? { range: targetRange(template, muscle), over: 6 } : { range: [8, 20], over: 4 };
}

function volumeTips(plan: Plan, exercises: Exercise[], exercisesById: ExercisesById, workouts: Workout[]) {
  const weekly = planMuscleSets(plan, exercisesById);
  const tips: CoachTip[] = [];
  for (const muscle of MAIN_MUSCLES) {
    const { range, over } = targetFor(plan, muscle);
    const [lo, hi] = range;
    const have = weekly[muscle] || 0;
    const name = muscleLabel(muscle).toLowerCase();
    // Its plan items, where it's a main muscle: { dayId, index, item, exercise }
    const items = plan.days.flatMap((day) =>
      day.items
        .map((item, index) => ({ day, index, item, exercise: exercisesById.get(item.exerciseId) }))
        .filter((x): x is MuscleItem => Boolean(x.exercise) && !x.item.extra && musclesOf(x.exercise)[muscle] === 1),
    );
    if (have < lo - 1) {
      const fix = addSets(plan, items, Math.ceil(lo - have), muscle, exercises, workouts);
      if (!fix) continue;
      tips.push({
        id: `volume:${muscle}:low`,
        kind: 'volume',
        title: `More for ${name}`,
        text: `Your plan gives ${name} ${sets(have)} a week. About ${lo}–${hi} grows them well (more helps a little, with smaller returns). ${fix.text}.`,
        apply: { label: 'Add to the plan', change: { plan: fix.plan } },
      });
    } else if (have > hi + over) {
      const fix = dropSet(plan, items);
      if (!fix) continue;
      tips.push({
        id: `volume:${muscle}:high`,
        kind: 'volume',
        title: `Fewer sets for ${name}`,
        text: `Your plan gives ${name} ${sets(have)} a week: more than most people recover from well, and about ${lo}–${hi} is plenty. ${fix.text}.`,
        apply: { label: 'Change the plan', change: { plan: fix.plan } },
      });
    }
  }
  return tips;
}

// A set more on up to 2 of its exercises; with none in the plan, its most used
// exercise (or the first one in the library) added to the day with the fewest sets.
function addSets(plan: Plan, items: MuscleItem[], need: number, muscle: string, exercises: Exercise[], workouts: Workout[]) {
  const room = items.filter((x) => x.item.sets < MOST_SETS).sort((a, b) => a.item.sets - b.item.sets);
  if (room.length) {
    const chosen = room.slice(0, 2);
    const extra = chosen.length === 1 && need > 1 && chosen[0].item.sets + 2 <= MOST_SETS ? 2 : 1;
    let next = plan;
    for (const x of chosen) next = updateDay(next, x.day.id, (d) => setItemSets(d, x.index, d.items[x.index].sets + extra));
    return { plan: next, text: `Add ${chosen.map((x) => `${extra === 2 ? '2 sets' : 'a set'} of ${x.exercise.name} (${x.day.name})`).join(' and ')}` };
  }
  const used = new Map<string, number>();
  for (const w of finishedWorkouts(workouts)) for (const e of w.entries) used.set(e.exerciseId, (used.get(e.exerciseId) || 0) + 1);
  const candidates = exercises
    .filter((e) => typeOf(e) === 'weight' && musclesOf(e)[muscle] === 1)
    .sort((a, b) => (used.get(b.id) || 0) - (used.get(a.id) || 0) || a.name.localeCompare(b.name));
  if (!candidates.length || !plan.days.length) return null;
  const size = (d: PlanDay) => d.items.filter((i) => !i.extra).reduce((s, i) => s + i.sets, 0);
  const day = [...plan.days].sort((a, b) => size(a) - size(b))[0];
  const count = Math.min(3, Math.max(2, need));
  return { plan: updateDay(plan, day.id, (d) => addItem(d, candidates[0].id, count)), text: `Add ${candidates[0].name}, ${count} sets, to ${day.name}` };
}

// A set less on its exercise with the most sets (keeping at least 2).
function dropSet(plan: Plan, items: MuscleItem[]) {
  const x = items.filter((i) => i.item.sets > 2).sort((a, b) => b.item.sets - a.item.sets)[0];
  if (!x) return null;
  return { plan: updateDay(plan, x.day.id, (d) => setItemSets(d, x.index, d.items[x.index].sets - 1)), text: `Drop a set of ${x.exercise.name} (${x.day.name})` };
}

// ---- Tests: the rep-out sets, and what they showed -----------------------------

// Every ticked test set, newest first. level: what's compared between tests:
// the estimated max for weight × reps, else the reps (at the same weight, for
// assisted) or the seconds held. gap (weight × reps): its reps minus what
// the set before it (same weight, with RPE) said was possible (reps + reps
// left): + you had more in you than you thought, − less.
export function testResults(workouts: Workout[], exercisesById: ExercisesById) {
  const results: TestResult[] = [];
  for (const w of finishedWorkouts(workouts)) {
    for (const e of w.entries) {
      const exercise = exercisesById.get(e.exerciseId);
      const test = e.sets.find((s) => s.test && isDoneSet(s));
      if (!exercise || !test) continue;
      const type = typeOf(exercise);
      if (type === 'weight' && !(val(test.weight) > 0)) continue;
      const before = e.sets.slice(0, e.sets.indexOf(test)).reverse().find((s) => s.done && s.weight === test.weight && val(s.rpe));
      results.push({
        exerciseId: exercise.id,
        name: exercise.name,
        type,
        date: w.startedAt,
        set: { weight: test.weight, reps: test.reps, time: test.time },
        level: type === 'weight' ? setLevel(test) : type === 'time' ? val(test.time) : val(test.reps),
        gap: type === 'weight' && before ? val(test.reps) - (val(before.reps) + (10 - val(before.rpe))) : null,
      });
    }
  }
  for (const r of results) {
    const previous = results.find((o) => o.exerciseId === r.exerciseId && o.date < r.date && (r.type !== 'assisted' || o.set.weight === r.set.weight));
    r.change = previous?.level ? r.level / previous.level - 1 : null;
  }
  return results;
}

// Your RPE, from the last 3 tests with a set before them: one test 3+ reps
// off, or 2+ on average over more, is worth counting in (up to 3 reps).
function rpeTip(results: TestResult[], settings: Settings): CoachTip[] {
  const gaps = results.filter((r) => r.gap != null).slice(0, 3).map((r) => r.gap as number);
  if (!gaps.length) return [];
  const average = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  if (Math.abs(average) < (gaps.length === 1 ? 3 : 2)) return [];
  const value = Math.max(-2, Math.min(3, Math.round(average)));
  if (value === (settings.rpeOffset || 0)) return [];
  const more = value > 0;
  const n = Math.abs(value);
  return [
    {
      id: `rpe:${value}`,
      kind: 'rpe',
      title: more ? 'Your RPE: you have more left than you think' : 'Your RPE: you have less left than you think',
      text: `In ${gaps.length === 1 ? 'your test' : `your last ${gaps.length} tests`} you did about ${n} ${n === 1 ? 'rep' : 'reps'} ${more ? 'more' : 'fewer'} than your RPE said was possible. Count that in, so the suggestions read your RPE about ${n} ${n === 1 ? 'rep' : 'reps'} ${more ? 'easier' : 'harder'}?`,
      apply: { label: 'Count it in', change: { setting: { key: 'rpeOffset', value } } },
    },
  ];
}

// The exercise in your plan done most in the last 8 weeks (3+ times, the
// last within 3 weeks) whose last test is 8+ weeks ago (or never): a main
// lift with weights, any bodyweight or assisted exercise, or a hold.
function testTip(planExercises: Exercise[], historyOf: HistoryOf, results: TestResult[], pendingTests: PendingTest[], now: number): CoachTip[] {
  let best: { exercise: Exercise; count: number } | null = null;
  for (const exercise of planExercises) {
    if (typeOf(exercise) === 'weight' && !isBigLift(exercise)) continue;
    const h = historyOf(exercise);
    if (h.length < 3 || now - Date.parse(h[0].date) > 3 * WEEK) continue;
    const lastTest = results.find((r) => r.exerciseId === exercise.id);
    if (lastTest && now - Date.parse(lastTest.date) < TEST_EVERY) continue;
    if (!best || h.length > best.count) best = { exercise, count: h.length };
  }
  if (!best) return [];
  const { exercise } = best as { exercise: Exercise };
  const type = typeOf(exercise);
  const what = type === 'time' ? 'hold as long as you can' : 'as many reps as you can';
  const why = type === 'weight' ? 'Real reps show your real level, and how accurate your RPE is.' : 'It shows your real level, to compare with next time.';
  return [
    {
      id: `test:${exercise.id}`,
      kind: 'test',
      title: `A test for ${exercise.name}`,
      text: `Once, on the last set of your next ${exercise.name}: ${what}, with good form. ${why}`,
      apply: { label: 'Add to next workout', change: { setting: { key: 'coachTests', value: [...pendingTests, { exerciseId: exercise.id, at: iso(now) }] } } },
    },
  ];
}

// ---- What's running, and what's going well -----------------------------------

function planned(exercises: Exercise[], exercisesById: ExercisesById, pendingTests: PendingTest[], settings: Settings, now: number) {
  const list: CoachPlanned[] = pendingTests
    .map((t) => exercisesById.get(t.exerciseId))
    .filter((e): e is Exercise => Boolean(e))
    .map((exercise) => ({
      id: `test:${exercise.id}`,
      text: `Test on the last set of your next ${exercise.name}`,
      undo: { label: 'Cancel', change: { setting: { key: 'coachTests', value: pendingTests.filter((t) => t.exerciseId !== exercise.id) } } },
    }));
  for (const exercise of exercises) {
    const id = repRangeIdFor(exercise, {}, now);
    if (!id) continue;
    const range = REP_RANGES.find((r) => r.id === id) ?? REP_RANGES[0];
    const [lo, hi] = isBigLift(exercise) ? range.big : range.other;
    list.push({
      id: `range:${exercise.id}`,
      text: `${exercise.name}: ${lo}–${hi} reps until ${shortWhen(exercise.repRangeUntil ?? '', new Date(now))}`,
      undo: { label: 'Stop', change: { exercise: { id: exercise.id, changes: { repRange: null, repRangeUntil: null } } } },
    });
  }
  if (settings.rpeOffset) {
    const n = Math.abs(settings.rpeOffset);
    list.push({
      id: 'rpe',
      text: `Your RPE is read ${n} ${n === 1 ? 'rep' : 'reps'} ${settings.rpeOffset > 0 ? 'easier' : 'harder'}, from your tests`,
      undo: { label: 'Stop', change: { setting: { key: 'rpeOffset', value: 0 } } },
    });
  }
  return list;
}

// Exercises with 4+ sessions in the last 8 weeks whose level rose 3% or more
// (the last two sessions against the first two): the top 3. Over 40% is
// still finding the right weight rather than getting stronger, so left out.
function goingWell(exercises: Exercise[], historyOf: HistoryOf) {
  const average = (a: Summary, b: Summary) => ((a.level ?? 0) + (b.level ?? 0)) / 2;
  return exercises
    .filter((e) => typeOf(e) === 'weight')
    .map((exercise) => ({ exercise, h: historyOf(exercise) }))
    .filter(({ h }) => h.length >= 4)
    .map(({ exercise, h }) => ({ name: exercise.name, change: average(h[0], h[1]) / average(h[h.length - 1], h[h.length - 2]) - 1, since: h[h.length - 1].date }))
    .filter((x) => x.change >= 0.03 && x.change <= 0.4)
    .sort((a, b) => b.change - a.change)
    .slice(0, 3);
}
