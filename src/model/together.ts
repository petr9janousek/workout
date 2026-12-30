// Training together on two phones. Each phone logs its own workout and
// shares it with a linked friend through the relay (data/relay.js).
//
// Linking, once: one phone shows a code
//   { kind: 'link', v: 1, pair, key, name }
// (pair: the pair's room id, key: their secret key); the other scans it. The
// phone that showed it writes slot 'a', the one that scanned it slot 'b'.
//
// A friend, saved in settings.linkedFriends:
//   { id, name, pair, key, slot, linkedAt, sentName?, color?, shareProgress? }
//   id: the pair id (one link, one friend); slot: this phone's slot ('a' or
//   'b', theirs is the other); sentName: your name as last sent to them (so a
//   new name goes too); color: how they look on this phone (FRIEND_COLORS);
//   shareProgress: false = they don't get your progress numbers
//
// Progress numbers (progressStats), when you share them, go in a slot of
// their own (slot + 'p'), written from Home when they change.
//
// What a phone writes to its slot (encrypted, see relay.js):
//   { v: 2, name, training, messages }
//   training: null, or the workout in progress while it's together with this
//     friend, everything the friend's phone needs to draw it as one of its own
//     workout pages (read-only, in the friend's colour):
//       { workout, exercises, past, settings }
//       workout:   the workout itself (sets, suggestions, warm-up ticks…)
//       exercises: the ones in it, with their ids ({ id, name, type, muscles… })
//       past:      enough history for "last time" and records (partner.js)
//       settings:  the ones the workout page uses (RPE, warm-up, stretching…)
//   messages: what was sent to the friend in this workout, oldest first, so
//          none is lost while their screen is off (up to MESSAGES_KEPT):
//          { e: '💪' } or { text } or { cheer: true, text }, each with { id, at }
//
// Starting together = writing your training to the friend's pair. The
// friend's Home then shows "Join <you>"; once both phones write a training,
// each shows the other's page live. No ids to match: if both started, both
// are simply training together.

import { createExercise, indexById } from './exercises.ts';
import { DEFAULT_SETTINGS } from './settings.ts';
import { exerciseToWire, historyFromPast, pastToWire } from './partner.ts';
import { DAY, activeDaysSince, activeMinutesThisWeek, weekStreak, bestWeekStreak, weeklyCounts, weeklyGoal, workoutsByDay, dayMarks } from './calendar.ts';
import { recentMuscleSets } from './muscles.ts';
import { recentRecords } from './records.ts';
import { finishedWorkouts } from './workouts.ts';
import { estimated1RM, isDoneSet } from './sets.ts';
import type { WireExercise, WirePast } from './partner.ts';
import type { Exercise, ExercisesById, Friend, Message, Plan, ProgressStats, Settings, SettingKey, Workout } from './types.ts';

// What a phone writes to its slot, and the training in it (see the top).
export interface Training {
  workout: Workout;
  exercises: (WireExercise & { id: string })[];
  past: WirePast[];
  settings: Partial<Settings>;
}
export interface SlotData {
  v: 2;
  name: string;
  training: Training | null;
  messages: Message[];
}
export interface LinkCode {
  kind: 'link';
  v: 1;
  pair: string;
  key: string;
  name: string;
}

const LINK_KIND = 'link';
export const EMOJI = ['💪', '🦾', '🥵', '💀', '😴', '💕'];
const TRAINING_HOURS = 4; // a training older than this is over, even if the phone never said so
const SHARED_SETTINGS: SettingKey[] = ['progression', 'repRange', 'weightStep', 'restSeconds', 'trackRpe', 'body', 'warmUp', 'stretching'];

export const makeLinkCode = ({ pair, key, name }: { pair: string; key: string; name: string }): LinkCode => ({ kind: LINK_KIND, v: 1, pair, key, name });

// Throws an Error with a message for people when it isn't a link code.
// data: whatever a scanned code held.
export function readLinkCode(data: Partial<Record<keyof LinkCode, unknown>> | null | undefined) {
  if (data?.kind !== LINK_KIND) throw new Error("That's not a code for linking. On their phone: Train together → Link a friend → My code.");
  if (data.v !== 1 || typeof data.pair !== 'string' || typeof data.key !== 'string') {
    throw new Error('This code is from another version of the app. Update the app on both phones (reopen it) and try again.');
  }
  return { pair: data.pair, key: data.key, name: String(data.name || 'Friend').slice(0, 40) };
}

export const newFriend = ({ name, pair, key, slot }: Pick<Friend, 'name' | 'pair' | 'key' | 'slot'>, now = new Date().toISOString()): Friend => ({
  id: pair,
  name,
  pair,
  key,
  slot,
  linkedAt: now,
});

// The friend Train together is for: the one picked last, else the first.
export const pickFriend = (friends: Friend[], id: string | null | undefined) => friends.find((f) => f.id === id) || friends[0] || null;

export const theirSlot = (friend: Pick<Friend, 'slot'>) => (friend.slot === 'a' ? 'b' : 'a');

// Friends' colours to pick from: none of them orange (you), green (done) or
// red (delete). A new friend gets the first one no other friend has.
export const FRIEND_COLORS = ['#b197fc', '#f472b6', '#facc15', '#60a5fa', '#22d3ee', '#cbd5e1'];
export const freeColor = (friends: Pick<Friend, 'color'>[]) => FRIEND_COLORS.find((c) => !friends.some((f) => f.color === c)) || FRIEND_COLORS[friends.length % FRIEND_COLORS.length];
export const friendColor = (friend: Pick<Friend, 'id' | 'color'>, friends: Pick<Friend, 'id'>[] = []) =>
  friend.color || FRIEND_COLORS[Math.max(0, friends.findIndex((f) => f.id === friend.id)) % FRIEND_COLORS.length];

// The workout in progress, as the friend's phone needs it (see above).
// Only what's yours: partners on your phone and the sharing itself stay home.
function sharedTraining({ workout, exercisesById, workouts, settings }: { workout: Workout; exercisesById: ExercisesById; workouts: Workout[]; settings: Settings }): Training {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { partners, together, turn, ...yours } = workout;
  const ids = [...new Set(workout.entries.map((e) => e.exerciseId))];
  return {
    workout: yours,
    exercises: ids.map((id) => ({ id, ...exerciseToWire(exercisesById.get(id) || { name: 'Exercise' }) })),
    past: pastToWire(ids, workouts.filter((w) => w.finishedAt), workout.startedAt),
    settings: Object.fromEntries(SHARED_SETTINGS.map((k) => [k, settings[k]])),
  };
}

// What to write to your slot. workout: the together workout, or null (then
// only your name goes: slotData({ name })).
// 30 messages: far more than a workout needs, and the slot stays well under
// the relay's size limit (relay/src/room.js: about 7 kB with a workout, 30 long
// messages add 6).
export const MESSAGES_KEPT = 30;
export const slotData = ({
  name,
  workout = null,
  exercisesById = new Map(),
  workouts = [],
  settings = DEFAULT_SETTINGS,
  messages = [],
}: {
  name: string;
  workout?: Workout | null;
  exercisesById?: ExercisesById;
  workouts?: Workout[];
  settings?: Settings;
  messages?: Message[];
}): SlotData => ({
  v: 2,
  name,
  training: workout ? sharedTraining({ workout, exercisesById, workouts, settings }) : null,
  messages,
});

// Is the friend training now? read: what readFriend() returned (or null).
// Returns their training (see above), or null.
export function trainingNow(read: { data?: Partial<SlotData> | null } | null | undefined, now = Date.now()): Training | null {
  const training = read?.data?.training;
  if (!training?.workout?.startedAt) return null; // nothing, or from an older version of the app
  return now - Date.parse(training.workout.startedAt) < TRAINING_HOURS * 3600 * 1000 ? training : null;
}

// Their data, for drawing their page with the workout screen's own parts
// (DataOverride): their exercises, a stand-in history, their settings.
export function friendScope(training: Training) {
  const exercises: Exercise[] = training.exercises.map((e) => ({ ...createExercise(e.name, e.type), ...e }));
  return {
    exercises,
    exercisesById: indexById(exercises),
    workouts: historyFromPast(training.past, (i) => exercises[i]?.id),
    settings: { ...DEFAULT_SETTINGS, ...training.settings },
  };
}

// A summary of your training, for friends you share progress with (their
// Progress tab shows it on your tab there). Never your workouts themselves:
//   { v: 1, week: { days, goal }, streak, best, activeDays30, activeMinutes, records30, strength, days, muscles, body }
//   week: active days this week and the weekly goal; streak: weeks in a row
//   (best: the longest);
//   activeMinutes: WHO minutes of activities this week; strength: see below
//   days: your training days of the last 12 weeks, { '2026-12-01': 'g' }
//     ('g' gym, 'a' another activity of 20+ min, 'b' both), for the calendar
//   muscles: sets per muscle in the last 7 days ({ chest: 9.5 }), for the map
//   body: 'male' / 'female', for drawing it
// (best, days, muscles and body came later: a phone with an older version sends
// only the numbers.)
const SHARED_DAYS = 84;
export function progressStats({
  workouts,
  settings,
  activePlan = null,
  exercisesById,
  now = new Date(),
}: {
  workouts: Workout[];
  settings: Settings;
  activePlan?: Plan | null;
  exercisesById: ExercisesById;
  now?: Date;
}): ProgressStats {
  const goal = weeklyGoal(settings, activePlan);
  return {
    v: 1,
    week: { days: weeklyCounts(workouts, 1, now)[0].days, goal },
    streak: weekStreak(workouts, goal, now),
    best: bestWeekStreak(workouts, goal, now),
    activeDays30: activeDaysSince(workouts, 30, now),
    activeMinutes: Math.round(activeMinutesThisWeek(workouts, now)),
    records30: recentRecords(workouts, exercisesById, 30, now.getTime()).length,
    strength: strengthChange(workouts, now),
    days: sharedDays(workouts, now),
    muscles: Object.fromEntries(Object.entries(recentMuscleSets(workouts, exercisesById, 7, now.getTime())).map(([m, n]) => [m, Math.round(n * 2) / 2])),
    body: settings.body,
  };
}

function sharedDays(workouts: Workout[], now: Date) {
  const since = now.getTime() - SHARED_DAYS * DAY;
  const days: Record<string, 'g' | 'a' | 'b'> = {};
  for (const [key, list] of Object.entries(workoutsByDay(workouts.filter((w) => Date.parse(w.startedAt) >= since)))) {
    const { gym, active } = dayMarks(list);
    if (gym || active) days[key] = gym && active ? 'b' : gym ? 'g' : 'a';
  }
  return days;
}

// A friend's shared days back into calendar marks: key → { gym, active }.
export const marksFromShared = (days: Record<string, 'g' | 'a' | 'b'> = {}) =>
  Object.fromEntries(Object.entries(days).map(([key, c]) => [key, { gym: c !== 'a', active: c !== 'g' }]));

// Strength over the last 4 weeks: for each exercise done both in the last 4
// weeks and the 4 before, how much its best set (estimated 1RM) changed; the
// average of those, e.g. 0.05 = 5 % stronger. null: nothing to compare.
export function strengthChange(workouts: Workout[], now = new Date(), days = 28) {
  const end = now.getTime();
  const best = new Map<string, [number, number]>(); // exerciseId → [before, recent]
  for (const w of finishedWorkouts(workouts)) {
    const t = Date.parse(w.startedAt);
    const part = t > end - days * DAY && t <= end ? 1 : t > end - 2 * days * DAY && t <= end - days * DAY ? 0 : -1;
    if (part === -1 || w.kind) continue;
    for (const e of w.entries) {
      const top = Math.max(0, ...e.sets.filter(isDoneSet).map(estimated1RM));
      if (!top) continue;
      const pair = best.get(e.exerciseId) || ([0, 0] as [number, number]);
      pair[part] = Math.max(pair[part], top);
      best.set(e.exerciseId, pair);
    }
  }
  const changes = [...best.values()].filter(([a, b]) => a && b).map(([a, b]) => b / a - 1);
  return changes.length ? changes.reduce((s, c) => s + c, 0) / changes.length : null;
}

// Doing the friend's workout: their exercises in order (not the healthy
// extras), [{ name, type }], to find by name in yours (exercisesByName).
export function friendExercises(training: Training) {
  const theirs = new Map(training.exercises.map((e) => [e.id, e]));
  return training.workout.entries
    .filter((e) => !e.extra && theirs.has(e.exerciseId))
    .map((e) => {
      const { name, type } = theirs.get(e.exerciseId)!;
      return { name, type };
    });
}
