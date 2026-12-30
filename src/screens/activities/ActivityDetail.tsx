import BackButton from '../../components/ui/BackButton.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { go, back } from '../../hooks/useRoute.ts';
import { activityLabel, activitySummary, countsAsActiveDay, whoMinutes, MIN_ACTIVE_MINUTES } from '../../model/activities.ts';
import { SportIcon } from '../../components/ui/Icon.tsx';
import { formatDate, formatTime } from '../../model/format.ts';
import { ask } from '../../components/ui/Dialog.tsx';
import type { Activity } from '../../model/types.ts';

// One logged activity: what, when, how long and hard; change or delete it.
// Address: #/history/<id>
export default function ActivityDetail({ activity }: { activity: Activity }) {
  const { actions } = useData();
  const label = activityLabel(activity);

  async function remove() {
    if (!(await ask(`Delete “${label}” on this day?`, { ok: 'Delete', danger: true }))) return;
    actions.deleteWorkout(activity.id);
    back('progress');
  }

  return (
    <div>
      <BackButton label="Progress" fallback={['progress']} />
      <h1 className="activity-title">
        <span className="activity-title-icon" aria-hidden="true">
          <SportIcon type={activity.activity} size={30} />
        </span>
        {label}
      </h1>
      <p className="muted">
        {formatDate(activity.startedAt)} · {formatTime(activity.startedAt)}
      </p>

      <section className="card">
        <p className="activity-summary">{activitySummary(activity)}</p>
        {(activity.heartRate ?? 0) > 0 && <p className="small">Average heart rate: {activity.heartRate} bpm</p>}
        <p className="muted small">
          {countsAsActiveDay(activity)
            ? `Counts as an active day${whoMinutes(activity) ? `, and ${whoMinutes(activity)} active minutes toward the WHO's 150 a week` : ''}.`
            : `Shorter than ${MIN_ACTIVE_MINUTES} minutes, so it doesn't count as an active day.`}
        </p>
        {activity.notes && <p className="notes-view">{activity.notes}</p>}
      </section>

      <div className="actions">
        <button className="btn btn-secondary btn-wide" onClick={() => go('progress', 'workout', activity.id, 'edit')}>Edit</button>
        <button className="btn btn-danger-ghost btn-wide" onClick={remove}>Delete</button>
      </div>
    </div>
  );
}
