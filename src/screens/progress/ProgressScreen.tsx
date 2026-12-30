import { lazy, Suspense } from 'react';
import WorkoutDetail from './WorkoutDetail.tsx';
import FriendProgress from './FriendProgress.tsx';
import ExerciseList from './ExerciseList.tsx';
import RecentRecords from './RecentRecords.tsx';
import ActivityDetail from '../activities/ActivityDetail.tsx';
import ActivityForm from '../activities/ActivityForm.tsx';
import ExercisePage from '../exercises/ExercisePage.tsx';
import MuscleCard from '../../components/charts/MuscleCard.tsx';
import HabitCard from '../../components/charts/HabitCard.tsx';
import BodyWeightCard from '../../components/charts/BodyWeightCard.tsx';
import PhotosCard from '../../components/photos/PhotosCard.tsx';
const PhotosPage = lazy(() => import('./PhotosPage.tsx')); // the camera too: loaded only when opened
import SessionRow from '../../components/workout/SessionRow.tsx';
import FoldCard from '../../components/ui/FoldCard.tsx';
import TitleTabs from '../../components/ui/TitleTabs.tsx';
import CoachView from '../plans/CoachView.tsx';
import { PeopleBar, PeoplePages } from '../../components/ui/People.tsx';
import Tour from '../../components/ui/Tour.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { relayReady } from '../../data/relay.ts';
import { useFriendsOnce } from '../../hooks/useFriend.ts';
import { useSessionState } from '../../hooks/useSessionState.ts';
import { useCoachReport } from '../../hooks/useCoachReport.ts';
import { go } from '../../hooks/useRoute.ts';
import { finishedWorkouts } from '../../model/workouts.ts';
import { isActivity } from '../../model/activities.ts';
import { recentMuscleSets } from '../../model/muscles.ts';
import { weeklyGoal, weeklyCounts } from '../../model/calendar.ts';
import { friendColor } from '../../model/together.ts';
import type { Person } from '../../components/ui/People.tsx';
import type { TourStep } from '../../components/ui/Tour.tsx';
import type { FriendRead } from '../../data/relay.ts';
import type { Activity, Friend, ProgressStats, Workout } from '../../model/types.ts';

// The Progress tab: how you're doing. PROGRESS | COACH on top (the title is
// the switch; Coach: CoachView, its tips, tests and what's going well; not
// there with the coach hidden). With linked friends, everyone's page side by
// side as in a workout (People.tsx): names on top, swipe between pages, and
// swiping on from the last one brings the Coach; a friend's page
// (FriendProgress) shows what they share. Your page: the
// habit card with the calendar (tap a day to see what you did), this week's
// records, body weight,
// muscles this week, your exercises (each opens into its chart, next and
// last time, and More for its page) and, last, every workout and activity.
// Addresses (after #/progress):
//   workout/<id>[/edit[/add]]   one finished workout or activity
//   exercise/<id>[/how|/edit…]  your progress on one exercise, linked to how to do it
//   photos[/camera]             progress photos, and taking one
export default function ProgressScreen({ path }: { path: string[] }) {
  const { workouts } = useData();
  const [first, id, mode, sheet] = path;

  if (first === 'workout') {
    const activity = workouts.find((w): w is Activity => w.id === id && isActivity(w));
    if (activity) return mode === 'edit' ? <ActivityForm key={id} activity={activity} /> : <ActivityDetail activity={activity} />;
    return <WorkoutDetail workoutId={id} editing={mode === 'edit'} picking={sheet === 'add'} />;
  }
  if (first === 'photos')
    return (
      <Suspense fallback={null}>
        <PhotosPage camera={id === 'camera'} />
      </Suspense>
    );
  if (first === 'exercise') return <ExercisePage key={id} prefix={['progress', 'exercise']} path={path.slice(1)} start="progress" backLabel="Progress" />;
  return <ProgressHome />;
}

function ProgressHome() {
  const { settings, workouts, activePlan } = useData();
  const friends = relayReady ? settings.linkedFriends : [];
  const reads = useFriendsOnce(friends);
  const report = useCoachReport();
  const [shown, choose] = useSessionState('progress.person', 'me');
  const [coachOn, showCoach] = useSessionState('progress.coach', false);

  // You and each linked friend, the same way as in a workout: names on top
  // with this week against the goal, pages to swipe between; then the Coach.
  const goal = weeklyGoal(settings, activePlan);
  const thisWeek = (stats: Pick<ProgressStats, 'week'>) => `${stats.week.days}/${stats.week.goal} this week`;
  const people: (Person & { friend?: Friend; read?: FriendRead | null })[] = [
    { id: 'me', name: settings.name || 'You', color: 'var(--accent)', detail: thisWeek({ week: { days: weeklyCounts(workouts, 1)[0].days, goal } }) },
    ...friends.map((f) => {
      const read = reads[f.id];
      const stats = read?.stats?.v === 1 ? read.stats : null;
      return { id: f.id, name: f.name, color: friendColor(f, friends), friend: f, read, waiting: read === undefined, detail: stats ? thisWeek(stats) : read === undefined ? '…' : 'not shared' };
    }),
  ];
  const onCoach = Boolean(report) && coachOn;
  const swipe = (id: string) => (id === 'coach' ? showCoach(true) : (showCoach(false), choose(id)));

  if (!friends.length && !report) {
    return (
      <div>
        <h1>Progress</h1>
        <MyProgress />
      </div>
    );
  }
  return (
    <div>
      {report ? (
        <TitleTabs
          label="Progress or coach"
          value={onCoach ? 'coach' : 'progress'}
          onChange={(v) => showCoach(v === 'coach')}
          tabs={[
            { value: 'progress', label: 'Progress' },
            { value: 'coach', label: 'Coach', count: report.tips.length },
          ]}
        />
      ) : (
        <h1>Progress</h1>
      )}
      {friends.length > 0 && !onCoach && (
        <div className="progress-people">
          <PeopleBar people={people} shown={shown} onChoose={choose} label="Whose progress" />
        </div>
      )}
      <PeoplePages
        people={people}
        more={report ? [{ id: 'coach', label: 'Coach' }] : []}
        shown={onCoach ? 'coach' : shown}
        onSwipe={swipe}
        label={(p) => `${p.name}'s progress`}
        stripe={false}
      >
        {(p) => (p.id === 'coach' ? <CoachView report={report!} /> : p.friend ? <FriendProgress friend={p.friend} color={p.color!} read={p.read} /> : <MyProgress />)}
      </PeoplePages>
    </div>
  );
}

function MyProgress() {
  const { workouts, settings, exercisesById } = useData();
  return (
    <>
      <HabitCard />
      <RecentRecords />
      {settings.trackBodyWeight && <BodyWeightCard />}
      <PhotosCard />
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

// The first visit's walkthrough (Tour.tsx); steps not on screen are skipped.
const PROGRESS_TOUR: TourStep[] = [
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
  const months: { month: string; items: Workout[] }[] = [];
  for (const w of list) {
    const month = new Date(w.startedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    if (months.at(-1)?.month !== month) months.push({ month, items: [] });
    months.at(-1)!.items.push(w);
  }

  return (
    <FoldCard id="allWorkouts" title="All workouts" count={list.length}>
      {list.length === 0 && <p className="muted small">Finished workouts and activities will show up here.</p>}
      {months.map(({ month, items }) => (
        <div key={month} className="month-group">
          <h4 className="subhead">{month}</h4>
          {items.map((w) => (
            <SessionRow key={w.id} workout={w} onOpen={() => go('progress', 'workout', w.id)} />
          ))}
        </div>
      ))}
    </FoldCard>
  );
}
