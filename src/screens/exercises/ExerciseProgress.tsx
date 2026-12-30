import ExerciseChart from '../../components/charts/ExerciseChart.tsx';
import Suggestion from '../../components/ui/Suggestion.tsx';
import FoldCard from '../../components/ui/FoldCard.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { exerciseHistory, recentSessions } from '../../model/workouts.ts';
import { suggestNext } from '../../model/progression.ts';
import { settingsFor } from '../../model/settings.ts';
import { typeOf } from '../../model/exercises.ts';
import { formatSetList } from '../../model/sets.ts';
import { formatDate, formatNumber, formatTotal, formatSigned, formatSeconds, count } from '../../model/format.ts';
import type { HistoryPoint } from '../../model/workouts.ts';
import type { Exercise, ExerciseType } from '../../model/types.ts';

// Personal records for each exercise type: [label, field, format].
type Field = 'topWeight' | 'best1RM' | 'volume' | 'bestReps' | 'totalReps' | 'longestTime' | 'totalTime';
const RECORDS: Record<ExerciseType, [string, Field, (value: number) => string][]> = {
  weight: [
    ['Heaviest', 'topWeight', (v) => `${formatNumber(v)} kg`],
    ['Est. 1RM', 'best1RM', (v) => `${formatNumber(v)} kg`],
    ['Best volume', 'volume', (v) => `${formatTotal(v)} kg`],
  ],
  reps: [
    ['Best set', 'bestReps', (v) => `${v} reps`],
    ['Most in a day', 'totalReps', (v) => `${v} reps`],
  ],
  assisted: [
    ['Best load', 'topWeight', (v) => formatSigned(v, 'kg')],
    ['Best set', 'bestReps', (v) => `${v} reps`],
  ],
  time: [
    ['Longest hold', 'longestTime', formatSeconds],
    ['Most in a day', 'totalTime', formatSeconds],
  ],
};

// The session with the highest value of a field (the first of equals).
const bestBy = (history: HistoryPoint[], field: Field) => history.reduce((a, b) => (b[field] > a[field] ? b : a));

// "Heaviest 45 kg · 13 sessions": the first record and how often, in one line.
export function bestLine(exercise: Exercise, history: HistoryPoint[]) {
  const [label, field, format] = RECORDS[typeOf(exercise)][0];
  return `${label} ${format(bestBy(history, field)[field])} · ${count(history.length, 'session')}`;
}

// Your progress on one exercise: what to do next time, records, a chart and
// every session. The exercise's Progress page; nothing if it was never done.
export default function ExerciseProgress({ exercise }: { exercise: Exercise }) {
  const { workouts, settings } = useData();
  const type = typeOf(exercise);
  const history = exerciseHistory(workouts, exercise.id);
  if (!history.length) return null;

  const next = suggestNext(recentSessions(workouts, exercise.id), exercise, settingsFor(settings, exercise))!; // it has history

  return (
    <section className="exercise-progress">
      <Suggestion suggestion={next} title={`Next time: ${formatSetList(next.sets, type)}`} />

      <div className="records">
        {RECORDS[type].map(([label, field, format]) => {
          const best = bestBy(history, field);
          return (
            <div key={label} className="record">
              <span className="record-label">{label}</span>
              <span className="record-value">{format(best[field])}</span>
              <span className="muted small">{formatDate(best.date)}</span>
            </div>
          );
        })}
      </div>

      <section className="card">
        <ExerciseChart exercise={exercise} history={history} />
      </section>

      <FoldCard id="exerciseSessions" title="Sessions" count={history.length}>
        {[...history].reverse().map((h) => (
          <div key={h.workoutId} className="session-row">
            <span className="muted">{formatDate(h.date)}</span>
            <span>{formatSetList(h.sets, type)}</span>
          </div>
        ))}
      </FoldCard>
    </section>
  );
}
