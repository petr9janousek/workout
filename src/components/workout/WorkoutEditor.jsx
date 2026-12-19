import ExercisePicker from './ExercisePicker.jsx';
import ExerciseCard from './ExerciseCard.jsx';
import Icon from '../ui/Icon.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { planEntry } from '../../model/progression.js';
import { lastSession, lastNoteOf } from '../../model/workouts.js';
import { setsBefore } from '../../model/records.js';
import { similarExercises } from '../../model/muscles.js';
import { exerciseName } from '../../model/exercises.js';
import { ask } from '../../components/ui/Dialog.jsx';

// A new entry for `exercise` in this workout, planned from its history (see
// planEntry). In a finished workout (fixing it), the sets count as done.
export function useNewEntry(workout) {
  const { workouts, settings } = useData();
  return (exercise, setCount = null) => planEntry(exercise, { workouts, settings, startedAt: workout.startedAt }, Boolean(workout.finishedAt), setCount);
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
export default function WorkoutEditor({ workout, onChange, picking, onOpenPicker, onClosePicker, swapping, onOpenSwap, onCloseSwap, onOpenExercise, canOpen = () => true, keepSwap, cheer = null, children }) {
  const { workouts, exercises, exercisesById } = useData();
  const newEntry = useNewEntry(workout);
  const finished = Boolean(workout.finishedAt);

  const update = (changes) => onChange({ ...workout, ...changes });
  const updateEntry = (entryId, change) =>
    update({ entries: workout.entries.map((e) => (e.id === entryId ? change(e) : e)) });

  function addExercise(exercise) {
    update({ entries: [...workout.entries, newEntry(exercise)] });
    onClosePicker();
  }

  // Machine taken: today's workout gets another exercise in the same place,
  // with as many sets, filled from its own history. The plan is unchanged.
  // swappedFrom remembers the plan's exercise (also after swapping twice).
  function swapEntry(entryId, exercise) {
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
    onCloseSwap();
  }
  const swapNote = (entry) =>
    entry.swapKept
      ? { kept: true }
      : entry.swappedFrom && keepSwap
        ? { from: exerciseName(exercisesById.get(entry.swappedFrom)), onKeep: () => keepSwap.keep(entry) }
        : null;
  const swapEntryNow = swapping && workout.entries.find((e) => e.id === swapping);

  // The bin on an exercise. Healthy extras are optional, so it says so;
  // either way only this workout changes, never the plan.
  async function removeEntry(entry) {
    const name = exerciseName(exercisesById.get(entry.exerciseId));
    const question = entry.extra
      ? `Skip ${name} today? It's an optional healthy extra and stays in your plan.`
      : finished
        ? `Remove ${name} from this workout?`
        : `Remove ${name} from today's workout?${workout.planId ? ' Your plan stays the same.' : ''}`;
    if (!(await ask(question, { ok: entry.extra ? 'Skip' : 'Remove', danger: !entry.extra }))) return;
    update({ entries: workout.entries.filter((e) => e.id !== entry.id) });
  }

  return (
    <div className="editor">
      {workout.entries.length === 0 && <p className="empty">Add your first exercise to get going.</p>}

      {workout.entries.map((entry) => (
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
          swapNote={swapNote(entry)}
          onCheer={cheer && ((set) => cheer.onCheer(set, exercisesById.get(entry.exerciseId)))}
          cheered={cheer?.cheered}
        />
      ))}

      <button className="btn btn-secondary btn-wide" onClick={onOpenPicker}>
        <Icon name="plus" size={18} /> Add exercise
      </button>

      {children}

      <label className="notes">
        <span>Notes</span>
        <textarea rows={2} placeholder="How did it feel?" value={workout.notes} onChange={(e) => update({ notes: e.target.value })} />
      </label>

      {picking && <ExercisePicker onPick={addExercise} onClose={onClosePicker} />}
      {swapEntryNow && (
        <ExercisePicker
          onPick={(exercise) => swapEntry(swapEntryNow.id, exercise)}
          onClose={onCloseSwap}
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
