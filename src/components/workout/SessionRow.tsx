import Icon, { SportIcon } from '../ui/Icon.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { isActivity, activityLabel, activitySummary } from '../../model/activities.ts';
import { workoutTotals } from '../../model/workouts.ts';
import { countRecords } from '../../model/records.ts';
import { formatDate, formatTime, formatDuration, formatTotal } from '../../model/format.ts';

// One finished workout or activity as a row in a list. The round icon uses
// the calendar's colours: a filled circle for the gym, a ring for activities.
// showDate: false when the list is already one day (shows the time instead).

// Numbers stay with their units when the line wraps: "5.7 km", "55 min".
import type { Workout } from '../../model/types.ts';

const keepUnits = (text: string) => text.replace(/ (min|h|km|mi|kcal|\/km|\/mi)\b/g, '\u00a0$1');

export default function SessionRow({ workout: w, onOpen, showDate = true }: { workout: Workout; onOpen: () => void; showDate?: boolean }) {
  const { workouts, exercisesById } = useData();
  const when = showDate ? formatDate(w.startedAt) : formatTime(w.startedAt);

  if (isActivity(w)) {
    return (
      <button className="session-row-btn" onClick={onOpen}>
        <span className="session-icon ring"><SportIcon type={w.activity} size={18} /></span>
        <span className="row-text">
          <strong>{activityLabel(w)}</strong>
          <span className="muted">{when} · {keepUnits(activitySummary(w))}</span>
        </span>
        <Icon name="chevron" size={16} />
      </button>
    );
  }

  const t = workoutTotals(w);
  const records = countRecords(w, workouts, exercisesById);
  const parts = [when, formatDuration(Date.parse(w.finishedAt!) - Date.parse(w.startedAt)), `${t.sets}\u00a0sets`];
  if (t.volume > 0) parts.push(`${formatTotal(t.volume)}\u00a0kg`);
  return (
    <button className="session-row-btn" onClick={onOpen}>
      <span className="session-icon filled"><Icon name="exercises" size={18} /></span>
      <span className="row-text">
        <strong>{w.name || 'Workout'}</strong>
        <span className="muted">
          {keepUnits(parts.join(' · '))}
          {records > 0 && (
            <>
              {' · '}
              <span className="record-count" aria-label={`${records} personal records`}>
                <Icon name="trophy" size={12} />
                {records}
              </span>
            </>
          )}
        </span>
      </span>
      <Icon name="chevron" size={16} />
    </button>
  );
}
