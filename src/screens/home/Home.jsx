import { useState } from 'react';
import FitHeading from '../../components/ui/FitHeading.jsx';
import WeekStrip from '../../components/charts/WeekStrip.jsx';
import Icon from '../../components/ui/Icon.jsx';
import LinkCard from '../../components/ui/LinkCard.jsx';
import TogetherStart, { useTogetherHome } from './TogetherActions.jsx';
import { relayReady } from '../../data/relay.js';
import Tour from '../../components/ui/Tour.jsx';
import DataSafety from './DataSafety.jsx';
import PlanCard from './PlanCard.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { go, openTab } from '../../hooks/useRoute.js';
import { finishedWorkouts } from '../../model/workouts.js';
import { nextDayIndex } from '../../model/plans.js';
import { exerciseName, typeOf } from '../../model/exercises.js';
import { recentRecords } from '../../model/records.js';
import { dayKey, workoutsByDay, thisWeek, dayMarks, weeklyGoal } from '../../model/calendar.js';
import { formatSet } from '../../model/sets.js';
import { formatDate, shortWhen } from '../../model/format.js';

// Home: today. Top to bottom: this week, a backup reminder when one is due,
// partners' workouts waiting to be handed over, then the ways to start: your
// plan's day (never the only way; with Train together under its Start), an
// empty workout or an activity. Then this week's records, Friends and
// Settings. While a workout runs, the workout replaces this screen (see
// HomeScreen.jsx).
export default function Home() {
  const { workouts, activePlan, settings } = useData();
  useTogetherHome();
  const finished = finishedWorkouts(workouts);
  const trainedToday = finished.some((w) => dayKey(new Date(w.startedAt)) === dayKey(new Date()));
  const hasPlan = activePlan && activePlan.days.length > 0;

  // The plan day on the card: the next one, unless another was picked (for this plan).
  const [pick, setPick] = useState(null); // { planId, index } | null
  const next = hasPlan ? nextDayIndex(activePlan, workouts) : 0;
  const index = hasPlan && pick?.planId === activePlan.id && pick.index < activePlan.days.length ? pick.index : next;

  return (
    <div className="home">
      <FitHeading>{trainedToday ? 'Nice work today' : 'Ready to train'}</FitHeading>

      <WeekStrip onOpen={() => openTab('progress')} />
      <GoalNote />
      <DataSafety />
      <AutoFinishedNote />

      {settings.outbox.map((o) => (
        <LinkCard key={o.id} className="hand-over" icon="qr" title={`${o.data.to}'s workout is waiting`} sub="Show the code to their phone" onClick={() => go('home', 'send', o.id)} />
      ))}

      {hasPlan ? (
        <>
          <PlanCard plan={activePlan} index={index} next={next} onPick={(i) => setPick(i === next ? null : { planId: activePlan.id, index: i })} />
          <QuickStarts />
        </>
      ) : (
        <>
          <QuickStarts main />
          {relayReady && (
            <section className="card together-card">
              <TogetherStart />
            </section>
          )}
          <LinkCard
            className="get-plan"
            title="Want a plan?"
            sub="Ready-made plans for 2 to 6 days a week. Optional."
            onClick={() => openTab('plans', 'library')}
          />
        </>
      )}

      <RecentRecords />

      <Tour id="home" steps={HOME_TOUR} />
    </div>
  );
}

// The first visit's walkthrough (Tour.jsx); steps not on screen are skipped.
const HOME_TOUR = [
  { target: '.plan-hero-day', text: "Your plan's next workout. The arrows (or a swipe) show the plan's other days." },
  { target: '.plan-hero-more', text: "Its exercises, and whether to do the warm-up, the healthy extras and stretching. The ticks are remembered." },
  { target: '.plan-hero .btn-big', text: 'At the gym, start it here.' },
  {
    target: '.together-start, .together-link',
    text: relayReady
      ? 'Training with a friend? Link your phones once. Then one taps Start together, the other Join: you each log your own workout and see each other’s sets.'
      : 'Training with someone? One phone can log you both: in the workout, Train together on top. Their workout goes to their phone afterwards.',
  },
  { target: '.start-actions', text: 'Or start an empty workout and pick exercises as you go. Runs, swims and other activities go in Log activity.' },
  { target: '.tabbar .tab:nth-child(2)', text: 'Now tap Progress to see where your training shows up.', tap: true },
];

// A forgotten workout the app finished by itself (useForgottenWorkout): what
// happened, until you've seen it. See it opens the workout (to fix anything).
function AutoFinishedNote() {
  const { settings, workouts, actions } = useData();
  const note = settings.autoFinished;
  if (!note) return null;
  const saved = note.workoutId && workouts.some((w) => w.id === note.workoutId);
  const time = new Date(note.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const day = shortWhen(note.at);
  const dismiss = () => actions.setSetting('autoFinished', null);
  return (
    <section className="card auto-finished" role="status">
      <p>
        <strong>{note.name}</strong> was still running, so it ended at {time}
        {day === 'Today' ? '' : `, ${day}`}: 2 hours after anything last happened in it.
        {!saved && ' Nothing in it was ticked, so it wasn’t saved.'}
      </p>
      <div className="auto-finished-actions">
        {saved && (
          <button
            className="btn btn-secondary btn-small"
            onClick={() => {
              dismiss();
              openTab('progress', 'workout', note.workoutId);
            }}
          >
            See it
          </button>
        )}
        <button className="btn-text small-link" onClick={dismiss}>OK</button>
      </div>
    </section>
  );
}

// Under the week strip, once this week's goal is reached.
function GoalNote() {
  const { workouts, settings, activePlan } = useData();
  const byDay = workoutsByDay(workouts);
  const done = thisWeek().filter((d) => {
    const { gym, active } = dayMarks(byDay[dayKey(d)]);
    return gym || active;
  }).length;
  if (done < weeklyGoal(settings, activePlan)) return null;
  return <p className="goal-note small">Weekly goal reached. Rest days count too; a walk is a good one.</p>;
}

// Two small tiles: an empty workout, or a run, swim…
//   main: no plan, so the empty workout is the main way to start (solid icon)
function QuickStarts({ main = false }) {
  const { actions } = useData();
  return (
    <div className="start-actions">
      <button className="start-action" onClick={() => actions.startWorkout()}>
        <span className={main ? 'start-action-icon solid' : 'start-action-icon'}><Icon name="plus" size={18} /></span>
        <span className="start-action-title">Empty workout</span>
        <span className="start-action-sub">Pick as you go</span>
      </button>
      <button className="start-action" onClick={() => go('home', 'activity')}>
        <span className="start-action-icon"><Icon name="activity" size={18} /></span>
        <span className="start-action-title">Log activity</span>
        <span className="start-action-sub">Run, swim, dance…</span>
      </button>
    </div>
  );
}

// Personal records from the last 7 days; tap one to see the exercise.
function RecentRecords() {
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
              <button className="records-item" onClick={() => go('home', 'exercise', exerciseId)}>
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
