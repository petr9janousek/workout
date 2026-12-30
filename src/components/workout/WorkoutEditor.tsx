import { useState } from 'react';
import type { ReactNode } from 'react';
import ExercisePicker from './ExercisePicker.tsx';
import ExerciseCard from './ExerciseCard.tsx';
import Icon from '../ui/Icon.tsx';
import { HintButton } from '../ui/CardTitle.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { planEntry } from '../../model/progression.ts';
import { lastSession, lastNoteOf } from '../../model/workouts.ts';
import { setsBefore } from '../../model/records.ts';
import { similarExercises } from '../../model/muscles.ts';
import { exerciseName } from '../../model/exercises.ts';
import { ask } from '../../components/ui/Dialog.tsx';
import { groups, tidy, linkWith, unlink, partnerOf } from '../../model/supersets.ts';
import type { SwapNote } from './ExerciseCard.tsx';
import type { Entry, Exercise, Workout, WorkoutSet } from '../../model/types.ts';

// A new entry for `exercise` in this workout, planned from its history (see
// planEntry). In a finished workout (fixing it), the sets count as done.
export function useNewEntry(workout: Workout) {
  const { workouts, settings } = useData();
  return (exercise: Exercise, setCount: number | null = null) => planEntry(exercise, { workouts, settings, startedAt: workout.startedAt }, Boolean(workout.finishedAt), setCount);
}

// Edits one workout: its exercises, their sets, and notes.
// Used for the workout in progress (yours, and a training partner's), and
// for fixing old workouts. Every change goes to onChange(newWorkout).
//
// The exercise picker is opened and closed by the screen (it has its own
// address, so the back button closes it): picking, onOpenPicker, onClosePicker.
// Swapping works the same way: swapping (an entry id), onOpenSwap(entryId),
// onCloseSwap. Without onOpenSwap (fixing an old workout) there's no Swap.
// keepSwap: { inPlan(exerciseId), keep(entry) } for a workout of a plan day:
// a swapped plan exercise then offers "Keep in plan" (see ExerciseCard).
// onOpenExercise(id): tap an exercise's name to see how to do it (only where
// canOpen(id) says so, e.g. a partner's exercises you also have).
// children: shown after Add exercise, before the notes (the stretches).
// cheer: on a linked friend's page (together.js), { cheered: set ids, onCheer(set, exercise) }
// for cheering their records.
// Supersets (supersets.js) sit together in one frame. Superset under an
// exercise asks which other exercise of the workout goes with it (that one
// moves right after it); Unlink on the frame undoes it.
export default function WorkoutEditor({
  workout,
  onChange,
  picking,
  onOpenPicker,
  onClosePicker,
  swapping,
  onOpenSwap,
  onCloseSwap,
  onOpenExercise,
  canOpen = () => true,
  keepSwap,
  cheer = null,
  children,
}: {
  workout: Workout;
  onChange: (workout: Workout) => void;
  picking: boolean;
  onOpenPicker: () => void;
  onClosePicker: () => void;
  swapping?: string | null; // (none: fixing an old workout, no Swap)
  onOpenSwap?: (entryId: string) => void;
  onCloseSwap?: () => void;
  onOpenExercise?: ((exerciseId: string) => void) | null;
  canOpen?: (exerciseId: string) => boolean;
  keepSwap?: { inPlan: (exerciseId: string) => boolean; keep: (entry: Entry) => void } | null;
  cheer?: { cheered: Set<string>; onCheer: (set: WorkoutSet, exercise: Exercise | undefined) => void } | null;
  children?: ReactNode;
}) {
  const { workouts, exercises, exercisesById } = useData();
  const newEntry = useNewEntry(workout);
  const finished = Boolean(workout.finishedAt);

  const update = (changes: Partial<Workout>) => onChange({ ...workout, ...changes });
  const updateEntry = (entryId: string, change: (entry: Entry) => Entry) =>
    update({ entries: workout.entries.map((e) => (e.id === entryId ? change(e) : e)) });

  function addExercise(exercise: Exercise) {
    update({ entries: [...workout.entries, newEntry(exercise)] });
    onClosePicker();
  }

  // Machine taken: today's workout gets another exercise in the same place,
  // with as many sets, filled from its own history. The plan is unchanged.
  // swappedFrom remembers the plan's exercise (also after swapping twice).
  function swapEntry(entryId: string, exercise: Exercise) {
    update({
      entries: workout.entries.map((e) => {
        if (e.id !== entryId) return e;
        const entry = newEntry(exercise, e.sets.length);
        const from = e.swappedFrom || e.exerciseId;
        if (e.extra) entry.extra = true;
        if (keepSwap?.inPlan(from) && from !== exercise.id) entry.swappedFrom = from;
        return entry;
      }),
    });
    onCloseSwap?.();
  }
  const swapNote = (entry: Entry): SwapNote | null =>
    entry.swapKept
      ? { kept: true }
      : entry.swappedFrom && keepSwap
        ? { from: exerciseName(exercisesById.get(entry.swappedFrom)), onKeep: () => keepSwap.keep(entry) }
        : null;
  const swapEntryNow = swapping && workout.entries.find((e) => e.id === swapping);

  // The bin on an exercise. Healthy extras are optional, so it says so;
  // either way only this workout changes, never the plan.
  async function removeEntry(entry: Entry) {
    const name = exerciseName(exercisesById.get(entry.exerciseId));
    const question = entry.extra
      ? `Skip ${name} today? It's an optional healthy extra and stays in your plan.`
      : finished
        ? `Remove ${name} from this workout?`
        : `Remove ${name} from today's workout?${workout.planId ? ' Your plan stays the same.' : ''}`;
    if (!(await ask(question, { ok: entry.extra ? 'Skip' : 'Remove', danger: !entry.extra }))) return;
    update({ entries: tidy(workout.entries.filter((e) => e.id !== entry.id)) });
  }
  const indexOf = (entry: Entry) => workout.entries.indexOf(entry);
  const single = (entry: Entry) => partnerOf(workout.entries, indexOf(entry)) < 0;
  const partnersFor = (entry: Entry) => workout.entries.filter((e) => e !== entry && single(e));
  const canLink = (entry: Entry) => !finished && !cheer && single(entry) && partnersFor(entry).length > 0;
  const [linking, setLinking] = useState<Entry | null>(null); // the entry whose Superset was tapped
  const [hint, setHint] = useState(false);
  function linkTo(other: Entry) {
    update({ entries: linkWith(workout.entries, indexOf(linking!), indexOf(other)) });
    setLinking(null);
  }

  const card = (entry: Entry) => (
    <ExerciseCard
      key={entry.id}
      entry={entry}
      exercise={exercisesById.get(entry.exerciseId)}
      last={lastSession(workouts, entry.exerciseId, workout.startedAt)}
      lastNote={lastNoteOf(workouts, entry.exerciseId, workout.startedAt)}
      earlier={setsBefore(workouts, entry.exerciseId, workout.startedAt)}
      finished={finished}
      onChange={(change) => updateEntry(entry.id, change)}
      onRemove={() => removeEntry(entry)}
      onSwap={onOpenSwap && (() => onOpenSwap(entry.id))}
      onOpen={onOpenExercise && canOpen(entry.exerciseId) ? () => onOpenExercise(entry.exerciseId) : null}
      onSuperset={canLink(entry) ? () => setLinking(entry) : null}
      swapNote={swapNote(entry)}
      onCheer={cheer && ((set) => cheer.onCheer(set, exercisesById.get(entry.exerciseId)))}
      cheered={cheer?.cheered}
    />
  );

  return (
    <div className="editor">
      {workout.entries.length === 0 && <p className="empty">Add your first exercise to get going.</p>}

      {groups(workout.entries).map((g) =>
        g.items.length === 1 ? (
          card(g.items[0])
        ) : (
          <section key={g.items[0].id} className="superset" aria-label="Superset">
            <header className="superset-head">
              <Icon name="link" size={16} />
              <strong>Superset</strong>
              <span className="muted">· rest after both</span>
              {!finished && !cheer && (
                <button className="btn-text small-link" onClick={() => update({ entries: unlink(workout.entries, g.at) })}>
                  Unlink
                </button>
              )}
            </header>
            {g.items.map(card)}
          </section>
        ),
      )}

      <button className="btn btn-secondary btn-wide" onClick={onOpenPicker}>
        <Icon name="plus" size={18} /> Add exercise
      </button>

      {children}

      <label className="notes">
        <span>Notes</span>
        <textarea rows={2} placeholder="How did it feel?" value={workout.notes} onChange={(e) => update({ notes: e.target.value })} />
      </label>

      {linking && (
        <div className="dialog-backdrop" onClick={() => setLinking(null)}>
          <div className="dialog card superset-pick" role="dialog" aria-modal="true" aria-label="Superset with" onClick={(e) => e.stopPropagation()}>
            <div className="superset-pick-head">
              <p>
                <strong>{exerciseName(exercisesById.get(linking.exerciseId))}</strong> as a superset with:
              </p>
              <HintButton open={hint} onToggle={() => setHint(!hint)} about="supersets" />
            </div>
            {hint && (
              <p className="hint-text">
                A superset is two exercises done back to back: a set of one, straight away a set of the other, then
                rest. It saves time, and works best for exercises of different muscles (biceps and triceps, chest and
                back) that are close to each other in the gym.
              </p>
            )}
            <ul className="pick-list">
              {partnersFor(linking).map((e) => (
                <li key={e.id}>
                  <button className="pick-item" onClick={() => linkTo(e)}>
                    <span>{exerciseName(exercisesById.get(e.exerciseId))}</span>
                    <span className="muted small">{e.sets.length} sets</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="muted small">It moves right after it. You rest after both.</p>
            <button className="btn btn-secondary btn-wide" onClick={() => setLinking(null)}>Cancel</button>
          </div>
        </div>
      )}

      {picking && <ExercisePicker onPick={addExercise} onClose={onClosePicker} />}
      {swapEntryNow && (
        <ExercisePicker
          onPick={(exercise) => swapEntry(swapEntryNow.id, exercise)}
          onClose={onCloseSwap!}
          placeholder="Search all exercises"
          suggestionsTitle={`Instead of ${exerciseName(exercisesById.get(swapEntryNow.exerciseId))}, same muscles:`}
          suggestions={similarExercises(
            exercisesById.get(swapEntryNow.exerciseId) || { name: '' },
            exercises,
            new Set(workout.entries.map((e) => e.exerciseId)),
          ).slice(0, 6)}
        />
      )}
    </div>
  );
}
