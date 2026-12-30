import { useState } from 'react';
import ExerciseChart from '../../components/charts/ExerciseChart.tsx';
import FoldCard from '../../components/ui/FoldCard.tsx';
import Icon from '../../components/ui/Icon.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { go } from '../../hooks/useRoute.ts';
import { exerciseHistory, recentSessions } from '../../model/workouts.ts';
import { suggestNext } from '../../model/progression.ts';
import { settingsFor } from '../../model/settings.ts';
import { typeOf } from '../../model/exercises.ts';
import { formatSetList } from '../../model/sets.ts';
import { formatDate, count } from '../../model/format.ts';
import type { HistoryPoint } from '../../model/workouts.ts';
import type { Exercise } from '../../model/types.ts';

// Exercises done at least once, most recent first. Tap one to open it: its
// chart (with the switch), next and last time, and More (its page: records,
// every session). One open at a time.
export default function ExerciseList() {
  const { exercises, workouts } = useData();
  const [open, setOpen] = useState<string | null>(null);
  const tracked = exercises
    .map((exercise) => ({ exercise, history: exerciseHistory(workouts, exercise.id) }))
    .filter((t) => t.history.length > 0)
    .sort((a, b) => b.history.at(-1)!.date.localeCompare(a.history.at(-1)!.date));

  return (
    <FoldCard id="exercises" title="Exercises" count={tracked.length}>
      {tracked.length === 0 && <p className="muted small">Finish a workout and your exercises will appear here.</p>}
      {tracked.map((t) => (
        <ExerciseRow key={t.exercise.id} {...t} open={open === t.exercise.id} onToggle={() => setOpen(open === t.exercise.id ? null : t.exercise.id)} />
      ))}
    </FoldCard>
  );
}

function ExerciseRow({ exercise, history, open, onToggle }: { exercise: Exercise; history: HistoryPoint[]; open: boolean; onToggle: () => void }) {
  return (
    <div className="exercise-row">
      <button className="list-row" onClick={onToggle} aria-expanded={open}>
        <span className="row-text">
          <strong>{exercise.name}</strong>
          <span className="muted">
            {count(history.length, 'session')} · last {formatDate(history.at(-1)!.date)}
          </span>
        </span>
        <span className={open ? 'chevron down open' : 'chevron down'}>
          <Icon name="down" size={16} />
        </span>
      </button>
      {open && <ExerciseMore exercise={exercise} history={history} />}
    </div>
  );
}

function ExerciseMore({ exercise, history }: { exercise: Exercise; history: HistoryPoint[] }) {
  const { workouts, settings } = useData();
  const type = typeOf(exercise);
  const next = suggestNext(recentSessions(workouts, exercise.id), exercise, settingsFor(settings, exercise))!; // it has history
  return (
    <div className="exercise-row-more">
      <ExerciseChart exercise={exercise} history={history} />
      <table className="exercise-row-table small">
        <tbody>
          <tr>
            <th scope="row">Next</th>
            <td>{formatSetList(next.sets, type)}</td>
          </tr>
          <tr>
            <th scope="row">Last time</th>
            <td>{formatSetList(history.at(-1)!.sets, type)}</td>
          </tr>
        </tbody>
      </table>
      <button className="btn-text small-link" onClick={() => go('progress', 'exercise', exercise.id)}>
        Show more: records and every session
      </button>
    </div>
  );
}
