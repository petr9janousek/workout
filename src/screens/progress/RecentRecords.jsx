import Icon from '../../components/ui/Icon.jsx';
import { useData } from '../../data/DataProvider.tsx';
import { go } from '../../hooks/useRoute.ts';
import { exerciseName, typeOf } from '../../model/exercises.ts';
import { recentRecords } from '../../model/records.ts';
import { dayKey } from '../../model/calendar.ts';
import { formatSet } from '../../model/sets.ts';
import { formatDate } from '../../model/format.ts';

// Your personal records from the last 7 days, the 3 newest (Progress, under
// the habit card); tap one for its exercise. Nothing when there are none.
export default function RecentRecords() {
  const { workouts, exercisesById } = useData();
  const records = recentRecords(workouts, exercisesById, 7);
  if (!records.length) return null;
  const shown = records.slice(0, 3);
  return (
    <section className="card records-card">
      <h3 className="record-count">
        <Icon name="trophy" size={18} /> {records.length === 1 ? 'A new record this week' : `${records.length} new records this week`}
      </h3>
      <ul className="records-list">
        {shown.map(({ workout, exerciseId, set }) => {
          const exercise = exercisesById.get(exerciseId);
          return (
            <li key={set.id}>
              <button className="records-item" onClick={() => go('progress', 'exercise', exerciseId)}>
                <span>{exerciseName(exercise)}</span>
                <strong>{formatSet(set, typeOf(exercise))}</strong>
                <span className="muted small">{dayKey(new Date(workout.startedAt)) === dayKey(new Date()) ? 'Today' : formatDate(workout.startedAt).split(',')[0]}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {records.length > shown.length && <p className="muted small">and {records.length - shown.length} more</p>}
    </section>
  );
}
