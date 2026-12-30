import WorkoutEditor from '../../components/workout/WorkoutEditor.tsx';
import WorkoutSummary from '../../components/workout/WorkoutSummary.tsx';
import MuscleCard from '../../components/charts/MuscleCard.tsx';
import BackButton from '../../components/ui/BackButton.tsx';
import NotFound from '../../components/ui/NotFound.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { useStartWorkout } from '../../hooks/useStartWorkout.ts';
import { go, back } from '../../hooks/useRoute.ts';
import { workoutMuscleSets } from '../../model/muscles.ts';
import { typeOf, exerciseName } from '../../model/exercises.ts';
import { isDoneSet, formatSet } from '../../model/sets.ts';
import { formatDate, formatDuration, formatTime, keepLastWord } from '../../model/format.ts';
import { recordSetIds, setsBefore } from '../../model/records.ts';
import Icon from '../../components/ui/Icon.tsx';
import { ask } from '../../components/ui/Dialog.tsx';

// One finished workout: summary, muscles, sets. Repeat, edit or delete it.
// Addresses: #/progress/workout/<id>[/edit[/add]]
export default function WorkoutDetail({ workoutId, editing, picking }: { workoutId: string; editing: boolean; picking: boolean }) {
  const { workouts, exercisesById, actions } = useData();
  const startWorkout = useStartWorkout();
  const found = workouts.find((w) => w.id === workoutId && w.finishedAt);

  if (!found) {
    return <NotFound what="workout" label="Progress" fallback={['progress']} />;
  }
  const workout = found;

  async function remove() {
    if (!(await ask('Delete this workout permanently?', { ok: 'Delete', danger: true }))) return;
    actions.deleteWorkout(workout.id);
    back('progress');
  }

  const repeat = () => startWorkout(() => actions.startWorkout(workout));

  return (
    <div>
      <BackButton label="Progress" fallback={['progress']} />
      <h1>{keepLastWord(workout.name || formatDate(workout.startedAt))}</h1>
      <p className="muted">
        {workout.name && `${formatDate(workout.startedAt)} · `}
        {formatTime(workout.startedAt)} · {formatDuration(Date.parse(workout.finishedAt!) - Date.parse(workout.startedAt))}
      </p>
      <WorkoutSummary workout={workout} />
      <MuscleCard id="history" title="Muscles worked" sets={workoutMuscleSets(workout, exercisesById)} scale="workout" />

      {editing ? (
        <>
          <WorkoutEditor
            workout={workout}
            onChange={actions.saveWorkout}
            picking={picking}
            onOpenPicker={() => go('progress', 'workout', workout.id, 'edit', 'add')}
            onClosePicker={() => back('progress', 'workout', workout.id, 'edit')}
          />
          <button className="btn btn-primary btn-wide" onClick={() => back('progress', 'workout', workout.id)}>Done editing</button>
        </>
      ) : (
        <>
          {workout.entries.map((e) => {
            const exercise = exercisesById.get(e.exerciseId);
            const records = recordSetIds(e.sets, setsBefore(workouts, e.exerciseId, workout.startedAt), typeOf(exercise));
            return (
              <section key={e.id} className="card">
                <h3>{exerciseName(exercise)}</h3>
                {e.note && <p className="small workout-detail-note">{e.note}</p>}
                {!e.sets.length && <p className="muted small">Skipped</p>}
                <ol className="set-list">
                  {e.sets.filter(isDoneSet).map((s) => (
                    <li key={s.id}>
                      {formatSet(s, typeOf(exercise))}
                      {records.has(s.id) && (
                        <span className="record-count" role="img" aria-label="Personal record"> <Icon name="trophy" size={14} /></span>
                      )}
                    </li>
                  ))}
                </ol>
              </section>
            );
          })}
          {workout.notes && <p className="card notes-view">{workout.notes}</p>}

          <div className="actions">
            <button className="btn btn-primary btn-wide" onClick={repeat}>Repeat this workout</button>
            <button className="btn btn-secondary btn-wide" onClick={() => go('progress', 'workout', workout.id, 'edit')}>Edit</button>
            <button className="btn btn-danger-ghost btn-wide" onClick={remove}>Delete</button>
          </div>
        </>
      )}
    </div>
  );
}
