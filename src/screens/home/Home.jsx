import { useRef, useState } from 'react';
import FitHeading from '../../components/ui/FitHeading.jsx';
import BodyMap from '../../components/charts/BodyMap.jsx';
import WeekStrip from '../../components/charts/WeekStrip.jsx';
import Icon from '../../components/ui/Icon.jsx';
import LinkCard from '../../components/ui/LinkCard.jsx';
import TogetherStart, { useTogetherHome } from './TogetherActions.jsx';
import { relayReady } from '../../data/relay.js';
import Tour from '../../components/ui/Tour.jsx';
import DataSafety from './DataSafety.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { useRemembered } from '../../hooks/useRemembered.js';
import { go, openTab } from '../../hooks/useRoute.js';
import { finishedWorkouts } from '../../model/workouts.js';
import { nextDayIndex, lastPlanWorkout, dayMuscleSets, totalSets, sessionMinutes, dayToDo } from '../../model/plans.js';
import { restTarget } from '../../model/settings.js';
import { stretchesFor, minutesFor } from '../../model/warmup.js';
import { exerciseName, typeOf } from '../../model/exercises.js';
import { recentRecords } from '../../model/records.js';
import { dayKey, workoutsByDay, thisWeek, dayMarks, weeklyGoal } from '../../model/calendar.js';
import { formatSet } from '../../model/sets.js';
import { formatDate, keepLastWord, shortWhen } from '../../model/format.js';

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

      <LinkCard
        className="friends-link"
        icon="people"
        title="Friends"
        sub={settings.linkedFriends.length ? settings.linkedFriends.map((f) => f.name).join(', ') : relayReady ? 'Train together, each on your own phone' : 'Train together on one phone'}
        onClick={() => go('home', 'friends')}
      />
      <LinkCard className="settings-link" icon="settings" title="Settings" sub="Backup, rest time, progression and more" onClick={() => go('home', 'settings')} />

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
    target: relayReady ? '.together-start, .together-link' : '.friends-link',
    text: relayReady
      ? 'Training with a friend? Link your phones once. Then one taps Start together, the other Join: you each log your own workout and see each other’s sets.'
      : 'Training with someone? One phone can log you both: in the workout, Train together on top. Their workout goes to their phone afterwards.',
  },
  { target: '.start-actions', text: 'Or start an empty workout and pick exercises as you go. Runs, swims and other activities go in Log activity.' },
  { target: '.settings-link', text: 'Settings: your name, rest time, how the suggestions work, and backups. Everything is only on this phone, so save a backup now and then.' },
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

// The plan's day, top to bottom: the plan's name with "Next up" when the day
// shown is the next one, and Change plan; the day's name between arrows to the
// other days (a swipe works too) and a dot per day; the muscles it trains next to four small tiles (exercises, sets,
// minutes, when you last trained the plan); "All exercises" (folds open);
// the warm-up / healthy extras / stretching ticks; Start.
//   index: the day shown; next: the plan's next day; onPick(i): show day i
function PlanCard({ plan, index, next, onPick }) {
  const { workouts, exercisesById, settings, actions } = useData();
  const day = plan.days[index];
  const todo = dayToDo(day, settings); // without the extras when they're unticked
  const planned = day.items.length > 0;
  const last = lastPlanWorkout(plan, workouts);

  // Stretching's minutes, for the muscles of the day's own exercises.
  const load = dayMuscleSets({ ...day, items: day.items.filter((i) => !i.extra) }, exercisesById);
  const stretch = settings.stretching;
  const stretchMinutes = stretch === 'off' ? 0 : minutesFor(stretchesFor(load, stretch), stretch);
  const minutes = sessionMinutes(todo.items, restTarget(settings), { warmUp: settings.warmUp, moreMinutes: stretchMinutes });

  return (
    <section className="plan-hero">
      <div className="plan-hero-top">
        <button className="plan-hero-plan" onClick={() => openTab('plans', plan.id)}>
          {plan.name}
        </button>
        {index === next && <span className="plan-hero-next">Next up</span>}
        <button className="btn-text small-link" onClick={() => openTab('plans')}>Change plan</button>
      </div>

      <DayStepper plan={plan} index={index} next={next} onPick={onPick} />

      {planned ? (
        <>
          <div className="plan-hero-body">
            <div className="plan-hero-map">
              <BodyMap sets={dayMuscleSets(todo, exercisesById)} compact />
            </div>
            <div className="plan-hero-tiles">
              <Tile value={todo.items.length} label={todo.items.length === 1 ? 'exercise' : 'exercises'} />
              <Tile value={totalSets(todo)} label={totalSets(todo) === 1 ? 'set' : 'sets'} />
              <Tile value={`~${minutes}`} label="min" />
              <Tile value={last ? shortWhen(last.startedAt) : '–'} label="last time" />
            </div>
          </div>
          <div className="plan-hero-more">
            <DayList items={todo.items} />
            <DayOptions day={day} />
          </div>
          <button className="btn btn-primary btn-big" onClick={() => actions.startPlanDay(plan, day)}>
            Start {day.name}
          </button>
          <TogetherStart plan={plan} day={day} />
        </>
      ) : (
        <>
          <p className="muted small plan-hero-empty">No exercises planned for this day yet.</p>
          <button className="btn btn-primary btn-big" onClick={() => openTab('plans', plan.id, day.id)}>
            Plan {day.name}
          </button>
        </>
      )}
    </section>
  );
}

const Tile = ({ value, label }) => (
  <div className="plan-hero-tile">
    <strong>{value}</strong>
    <span>{label}</span>
  </div>
);

// The day's name with arrows on either side that go round the plan's days,
// and a dot per day under it (the next day's dot is a dimmer orange while
// another day is shown). A sideways swipe on the name works like the arrows.
function DayStepper({ plan, index, next, onPick }) {
  const n = plan.days.length;
  const day = plan.days[index];
  const touch = useRef(null);
  const step = (by) => onPick((index + by + n) % n);

  function onTouchEnd(e) {
    const start = touch.current;
    touch.current = null;
    if (!start || n < 2) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  }

  return (
    <div className="plan-hero-day">
      <div
        className="plan-hero-stepper"
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={onTouchEnd}
      >
        {n > 1 && (
          <button className="day-arrow" aria-label="Previous day" onClick={() => step(-1)}>
            <Icon name="back" size={20} />
          </button>
        )}
        <h2 className="day-title">{keepLastWord(day.name)}</h2>
        {n > 1 && (
          <button className="day-arrow" aria-label="Next day" onClick={() => step(1)}>
            <Icon name="chevron" size={20} />
          </button>
        )}
      </div>
      {n > 1 && (
        <div className="day-dots" aria-hidden="true">
          {plan.days.map((d, i) => (
            <span key={d.id} className={i === index ? 'on' : i === next ? 'next' : undefined} />
          ))}
        </div>
      )}
    </div>
  );
}

// "All exercises · 6", folded away by default (remembered on this phone).
function DayList({ items }) {
  const { exercisesById } = useData();
  const [open, setOpen] = useRemembered('home.plan.exercises.open', false);
  return (
    <>
      <button className="plan-hero-all" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>
          All exercises <span className="count">· {items.length}</span>
        </span>
        <span className={open ? 'chevron down open' : 'chevron down'}>
          <Icon name="down" size={16} />
        </span>
      </button>
      {open && (
        <ol className="plan-hero-list">
          {items.map((item, i) => (
            <li key={i}>
              <span>{exerciseName(exercisesById.get(item.exerciseId))}</span>
              <span className="muted">
                {item.extra && <span className="extra-tag">extra</span>}
                {item.sets} {item.sets === 1 ? 'set' : 'sets'}
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

// The ticks for what goes with the workout. They're the app's own settings,
// so they're remembered and the same as in Settings: the warm-up checklist
// (warmUp), the day's healthy extras (healthyExtras; only on a day that has
// them) and stretching at the end (stretching: ticking turns on the size
// used last, Quick at first).
function DayOptions({ day }) {
  const { settings, actions } = useData();
  const [stretchSize, setStretchSize] = useRemembered('home.stretch.size', 'quick');
  const stretching = settings.stretching !== 'off';

  function toggleStretch() {
    if (stretching) {
      setStretchSize(settings.stretching);
      actions.setSetting('stretching', 'off');
    } else {
      actions.setSetting('stretching', stretchSize);
    }
  }

  return (
    <div className="plan-hero-options">
      <CheckOption label="Warm-up" on={settings.warmUp} onToggle={() => actions.setSetting('warmUp', !settings.warmUp)} />
      {day.items.some((i) => i.extra) && (
        <CheckOption label="Healthy extras" on={settings.healthyExtras} onToggle={() => actions.setSetting('healthyExtras', !settings.healthyExtras)} />
      )}
      <CheckOption label="Stretch" on={stretching} onToggle={toggleStretch} />
    </div>
  );
}

const CheckOption = ({ label, on, onToggle }) => (
  <button className="check-option" role="checkbox" aria-checked={on} onClick={onToggle}>
    <span className="check-box">{on && <Icon name="check" size={12} />}</span>
    {label}
  </button>
);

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
