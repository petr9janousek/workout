import { useState } from 'react';
import WorkoutDetail from './WorkoutDetail.jsx';
import FriendProgress from './FriendProgress.jsx';
import ActivityDetail from '../activities/ActivityDetail.jsx';
import ActivityForm from '../activities/ActivityForm.jsx';
import ExercisePage from '../exercises/ExercisePage.jsx';
import { ExerciseChart } from '../exercises/ExerciseProgress.jsx';
import MuscleCard from '../../components/charts/MuscleCard.jsx';
import HabitCard from '../../components/charts/HabitCard.jsx';
import BodyWeightCard from '../../components/charts/BodyWeightCard.jsx';
import SessionRow from '../../components/workout/SessionRow.jsx';
import FoldCard from '../../components/ui/FoldCard.jsx';
import { PeopleBar, PeoplePages } from '../../components/ui/People.jsx';
import Tour from '../../components/ui/Tour.jsx';
import Icon from '../../components/ui/Icon.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { relayReady } from '../../data/relay.js';
import { useFriendsOnce } from '../../hooks/useFriend.js';
import { useSessionState } from '../../hooks/useSessionState.js';
import { go } from '../../hooks/useRoute.js';
import { finishedWorkouts, exerciseHistory, recentSessions } from '../../model/workouts.js';
import { isActivity } from '../../model/activities.js';
import { suggestNext } from '../../model/progression.js';
import { settingsFor } from '../../model/settings.js';
import { recentMuscleSets } from '../../model/muscles.js';
import { weeklyGoal, weeklyCounts } from '../../model/calendar.js';
import { typeOf } from '../../model/exercises.js';
import { friendColor } from '../../model/together.js';
import { formatSetList } from '../../model/sets.js';
import { formatDate } from '../../model/format.js';

// The Progress tab: you over time. With linked friends, everyone's page side
// by side as in a workout (People.jsx): names on top, swipe between pages;
// a friend's page (FriendProgress) shows what they share. Your page: the
// habit card with the calendar (tap a day to see what you did), body weight,
// muscles this week, your exercises (each opens into its chart, next and
// last time, and More for its page) and, last, every workout and activity.
// Addresses (after #/progress):
//   workout/<id>[/edit[/add]]   one finished workout or activity
//   exercise/<id>[/how|/edit…]  your progress on one exercise, linked to how to do it
export default function ProgressScreen({ path }) {
  const { workouts } = useData();
  const [first, id, mode, sheet] = path;

  if (first === 'workout') {
    const activity = workouts.find((w) => w.id === id && isActivity(w));
    if (activity) return mode === 'edit' ? <ActivityForm key={id} activity={activity} /> : <ActivityDetail activity={activity} />;
    return <WorkoutDetail workoutId={id} editing={mode === 'edit'} picking={sheet === 'add'} />;
  }
  if (first === 'exercise') return <ExercisePage key={id} prefix={['progress', 'exercise']} path={path.slice(1)} start="progress" backLabel="Progress" />;
  return <ProgressHome />;
}

function ProgressHome() {
  const { settings, workouts, activePlan } = useData();
  const friends = relayReady ? settings.linkedFriends : [];
  const reads = useFriendsOnce(friends);
  const [shown, choose] = useSessionState('progress.person', 'me');
  if (!friends.length) {
    return (
      <div>
        <h1>Progress</h1>
        <MyProgress />
      </div>
    );
  }

  // You and each linked friend, the same way as in a workout: names on top
  // with this week against the goal, pages to swipe between.
  const goal = weeklyGoal(settings, activePlan);
  const thisWeek = (stats) => `${stats.week.days}/${stats.week.goal} this week`;
  const people = [
    { id: 'me', name: settings.name || 'You', color: 'var(--accent)', detail: thisWeek({ week: { days: weeklyCounts(workouts, 1)[0].days, goal } }) },
    ...friends.map((f) => {
      const read = reads[f.id];
      const stats = read?.stats?.v === 1 ? read.stats : null;
      return { id: f.id, name: f.name, color: friendColor(f, friends), friend: f, read, waiting: read === undefined, detail: stats ? thisWeek(stats) : read === undefined ? '…' : 'not shared' };
    }),
  ];
  return (
    <div>
      <h1>Progress</h1>
      <div className="progress-people">
        <PeopleBar people={people} shown={shown} onChoose={choose} label="Whose progress" />
      </div>
      <PeoplePages people={people} shown={shown} onSwipe={choose} label={(p) => `${p.name}'s progress`} stripe={false}>
        {(p) => (p.friend ? <FriendProgress friend={p.friend} color={p.color} read={p.read} /> : <MyProgress />)}
      </PeoplePages>
    </div>
  );
}

function MyProgress() {
  const { workouts, settings, exercisesById } = useData();
  return (
    <>
      <HabitCard />
      {settings.trackBodyWeight && <BodyWeightCard />}
      <MuscleCard
        id="week"
        title="Muscles: last 7 days"
        sets={recentMuscleSets(workouts, exercisesById, 7)}
        scale="week"
        note="Sets per muscle. Helping muscles count as ½ a set. Research suggests roughly 10–20 sets per muscle a week for growth."
      />
      <ExerciseList />
      <AllWorkouts />
      <Tour id="progress" steps={PROGRESS_TOUR} />
    </>
  );
}

// The first visit's walkthrough (Tour.jsx); steps not on screen are skipped.
const PROGRESS_TOUR = [
  { target: '.month-calendar', text: 'Every day you trained, on the calendar. Tap a day to see what you did.' },
  { target: '.muscle-card', text: 'Which muscles got work in the last 7 days. Tap a muscle to see its sets.' },
  { target: '[data-fold="exercises"]', text: 'Each exercise you have done, with what to try next time. Tap one for its chart.' },
  { target: '[data-fold="allWorkouts"]', text: 'Every workout and activity, newest first. Tap one to see it or fix it.' },
  { target: '.progress-people', text: "You and your linked friends: tap a name or swipe for their progress (what they share with you)." },
  { target: '.tabbar .tab:nth-child(3)', text: 'Next, tap Plans.', tap: true },
];

// Every finished workout and activity, newest first, by month.
function AllWorkouts() {
  const { workouts } = useData();
  const list = finishedWorkouts(workouts);
  const months = [];
  for (const w of list) {
    const month = new Date(w.startedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    if (months.at(-1)?.month !== month) months.push({ month, items: [] });
    months.at(-1).items.push(w);
  }

  return (
    <FoldCard id="allWorkouts" title="All workouts" count={list.length}>
      {list.length === 0 && <p className="muted small">Finished workouts and activities will show up here.</p>}
      {months.map(({ month, items }) => (
        <div key={month} className="month-group">
          <h4 className="month-group-title">{month}</h4>
          {items.map((w) => (
            <SessionRow key={w.id} workout={w} onOpen={() => go('progress', 'workout', w.id)} />
          ))}
        </div>
      ))}
    </FoldCard>
  );
}

// Exercises done at least once, most recent first. Tap one to open it: its
// chart (with the switch), next and last time, and More (its page: records,
// every session). One open at a time.
function ExerciseList() {
  const { exercises, workouts } = useData();
  const [open, setOpen] = useState(null);
  const tracked = exercises
    .map((exercise) => ({ exercise, history: exerciseHistory(workouts, exercise.id) }))
    .filter((t) => t.history.length > 0)
    .sort((a, b) => b.history.at(-1).date.localeCompare(a.history.at(-1).date));

  return (
    <FoldCard id="exercises" title="Exercises" count={tracked.length}>
      {tracked.length === 0 && <p className="muted small">Finish a workout and your exercises will appear here.</p>}
      {tracked.map((t) => (
        <ExerciseRow key={t.exercise.id} {...t} open={open === t.exercise.id} onToggle={() => setOpen(open === t.exercise.id ? null : t.exercise.id)} />
      ))}
    </FoldCard>
  );
}

function ExerciseRow({ exercise, history, open, onToggle }) {
  return (
    <div className="exercise-row">
      <button className="list-row" onClick={onToggle} aria-expanded={open}>
        <span className="list-row-text">
          <strong>{exercise.name}</strong>
          <span className="muted small">
            {history.length} {history.length === 1 ? 'session' : 'sessions'} · last {formatDate(history.at(-1).date)}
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

function ExerciseMore({ exercise, history }) {
  const { workouts, settings } = useData();
  const type = typeOf(exercise);
  const next = suggestNext(recentSessions(workouts, exercise.id), exercise, settingsFor(settings, exercise));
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
            <td>{formatSetList(history.at(-1).sets, type)}</td>
          </tr>
        </tbody>
      </table>
      <button className="btn-text small-link" onClick={() => go('progress', 'exercise', exercise.id)}>
        Show more: records and every session
      </button>
    </div>
  );
}
