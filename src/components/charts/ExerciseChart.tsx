import LineChart from './LineChart.tsx';
import ChipGroup from '../ui/ChipGroup.tsx';
import { useSessionState } from '../../hooks/useSessionState.ts';
import { typeOf } from '../../model/exercises.ts';
import { round1 } from '../../model/format.ts';
import type { HistoryPoint } from '../../model/workouts.ts';
import type { Exercise, ExerciseType } from '../../model/types.ts';

type Metric = { id: keyof HistoryPoint & string; label: string; short?: string; unit: string; help: string };

// What can be charted for each exercise type.
const METRICS: Record<ExerciseType, Metric[]> = {
  weight: [
    { id: 'topWeight', label: 'Heaviest set', short: 'Heaviest', unit: 'kg', help: 'The heaviest weight you lifted that day.' },
    { id: 'best1RM', label: 'Est. 1-rep max', short: 'Est. max', unit: 'kg', help: 'Estimated max for a single rep, calculated from your best set. Lets sets with different reps be compared.' },
    { id: 'volume', label: 'Volume', unit: 'kg', help: 'Weight × reps, added up over all sets that day.' },
    { id: 'totalReps', label: 'Total reps', short: 'Reps', unit: 'reps', help: 'All reps added up.' },
  ],
  reps: [
    { id: 'bestReps', label: 'Best set', unit: 'reps', help: 'Most reps in a single set that day.' },
    { id: 'totalReps', label: 'Total reps', short: 'Reps', unit: 'reps', help: 'All reps added up.' },
  ],
  assisted: [
    { id: 'topWeight', label: 'Best load', unit: 'kg', help: 'Below zero = assistance, above = added weight. Going up is progress.' },
    { id: 'bestReps', label: 'Best set', unit: 'reps', help: 'Most reps in a single set that day.' },
    { id: 'totalReps', label: 'Total reps', short: 'Reps', unit: 'reps', help: 'All reps added up.' },
  ],
  time: [
    { id: 'longestTime', label: 'Longest hold', short: 'Longest', unit: 's', help: 'Your longest set that day, in seconds.' },
    { id: 'totalTime', label: 'Total time', short: 'Total', unit: 's', help: 'All sets added up, in seconds.' },
  ],
};

// The chart of one exercise, with a switch for what it shows (METRICS): on
// the exercise's Progress page and in Progress → Exercises when one is opened. The choice is
// remembered for the session, per exercise type.
// history: exerciseHistory(…), oldest first.
export default function ExerciseChart({ exercise, history }: { exercise: Exercise; history: HistoryPoint[] }) {
  const type = typeOf(exercise);
  const metrics = METRICS[type];
  const [metricId, setMetricId] = useSessionState(`exerciseChart.${type}`, metrics[0].id);
  const metric = metrics.find((m) => m.id === metricId) || metrics[0];
  return (
    <>
      <ChipGroup small label="Chart" options={metrics.map((m) => ({ value: m.id, label: m.short || m.label }))} value={metric.id} onChange={setMetricId} />
      <p className="muted small">
        <strong>{metric.label}:</strong> {metric.help.charAt(0).toLowerCase() + metric.help.slice(1)}
      </p>
      <LineChart key={metric.id} unit={metric.unit} points={history.map((h) => ({ date: h.date, value: round1(h[metric.id] as number) }))} />
    </>
  );
}
