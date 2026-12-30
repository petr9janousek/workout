import MonthCalendar from './MonthCalendar.tsx';
import CardTitle from '../ui/CardTitle.tsx';
import WeeksChart from './WeeksChart.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { weeklyGoal, habitOf } from '../../model/calendar.ts';
import type { habitFromShared } from '../../model/calendar.ts';
import type { marksFromShared } from '../../model/together.ts';
import { WHO_WEEKLY_MINUTES } from '../../model/activities.ts';

// The habit section of Progress: this week vs the goal, streaks in weeks,
// days since the last workout, the month calendar (tap a day to see what
// you did) and the last 12 weeks. Yours, or a linked friend's on their
// Progress page: habit (calendar.js habitFromShared) and marks (their days
// for the calendar, nothing to tap).
export default function HabitCard({
  habit = null,
  marks = null,
}: {
  habit?: ReturnType<typeof habitFromShared> | null;
  marks?: ReturnType<typeof marksFromShared> | null;
}) {
  const { workouts, settings, activePlan } = useData();
  const h = habit || habitOf(workouts, weeklyGoal(settings, activePlan));
  const reached = h.weeks.filter((w) => w.days >= h.goal).length;

  const stats = [
    { label: 'This week', value: `${h.weeks.at(-1)!.days}/${h.goal}` },
    { label: 'Streak', value: `${h.streak} wk` },
    { label: 'Best', value: h.best == null ? '–' : `${h.best} wk` },
    { label: 'Last active', value: h.since == null ? '–' : h.since === 0 ? 'today' : `${h.since} d ago` },
  ];

  return (
    <section className="card habit-card">
      <CardTitle
        title="Training habit"
        hint="Active days are gym workouts plus other activities of 20 minutes or more. Habits take a few months to form, and a missed day doesn't undo them; long gaps do. So a streak counts weeks that reach the weekly goal, and rest days never break it. The goal follows the plan, or is set in Settings. Active minutes come from other activities: the WHO recommends 150 minutes of moderate activity a week; hard minutes count double, easy ones (you could sing) not at all."
      />
      <div className="totals habit-stats">
        {stats.map((s) => (
          <div key={s.label} className="total">
            <span className="total-value">{s.value}</span>
            <span className="total-label">{s.label}</span>
          </div>
        ))}
      </div>

      <ActiveMinutes minutes={h.minutes} />

      {marks ? <MonthCalendar marks={marks} /> : <MonthCalendar workouts={workouts} />}

      <div className="habit-weeks">
        <div className="row-between">
          <h4 className="subhead">Last 12 weeks</h4>
          <span className="muted small">{reached} of 12 reached {h.goal} days</span>
        </div>
        <WeeksChart weeks={h.weeks} goal={h.goal} />
      </div>
    </section>
  );
}

// This week's active minutes against the WHO's 150 (other activities only:
// moderate counts once, hard twice, easy not at all).
function ActiveMinutes({ minutes }: { minutes: number }) {
  const share = Math.min(1, minutes / WHO_WEEKLY_MINUTES);
  return (
    <div className="active-minutes">
      <div className="row-between">
        <span className="small">Active minutes this week</span>
        <span className="small">
          <strong>{Math.round(minutes)}</strong> <span className="muted">/ {WHO_WEEKLY_MINUTES}</span>
        </span>
      </div>
      <div className="meter" role="img" aria-label={`${Math.round(minutes)} of ${WHO_WEEKLY_MINUTES} active minutes`}>
        <span style={{ width: `${share * 100}%` }} />
      </div>
    </div>
  );
}
