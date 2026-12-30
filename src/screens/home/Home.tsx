import { useState } from 'react';
import FitHeading from '../../components/ui/FitHeading.tsx';
import Icon from '../../components/ui/Icon.tsx';
import LinkCard from '../../components/ui/LinkCard.tsx';
import TogetherStart, { useTogetherHome } from './TogetherActions.tsx';
import { relayReady } from '../../data/relay.ts';
import Tour from '../../components/ui/Tour.tsx';
import DataSafety from './DataSafety.tsx';
import PlanCard from './PlanCard.tsx';
import { CoachTip } from '../plans/CoachView.tsx';
import { useCoachReport } from '../../hooks/useCoachReport.ts';
import { setSessionState } from '../../hooks/useSessionState.ts';
import { useData } from '../../data/DataProvider.tsx';
import { go, openTab } from '../../hooks/useRoute.ts';
import { finishedWorkouts } from '../../model/workouts.ts';
import { nextDayIndex } from '../../model/plans.ts';
import { dayKey } from '../../model/calendar.ts';
import { shortWhen } from '../../model/format.ts';

// Home: starting a workout. Top to bottom: a backup reminder when one is
// due, partners' workouts waiting to be handed over, then the ways to start:
// your plan's day (never the only way; with Train together under its Start),
// an empty workout or an activity; last, from the coach, a test set for your
// next workout and a way in to its tips. How you're doing is in Progress. While a workout runs, the workout replaces this screen (see
// HomeScreen.jsx).
export default function Home() {
  const { workouts, activePlan, settings } = useData();
  useTogetherHome();
  const finished = finishedWorkouts(workouts);
  const trainedToday = finished.some((w) => dayKey(new Date(w.startedAt)) === dayKey(new Date()));
  const hasPlan = activePlan && activePlan.days.length > 0;

  // The plan day on the card: the next one, unless another was picked (for this plan).
  const [pick, setPick] = useState<{ planId: string; index: number } | null>(null);
  const next = hasPlan ? nextDayIndex(activePlan, workouts) : 0;
  const index = hasPlan && pick?.planId === activePlan.id && pick.index < activePlan.days.length ? pick.index : next;

  return (
    <div className="home">
      <FitHeading>{trainedToday ? 'Nice work today' : 'Ready to train'}</FitHeading>

      <DataSafety />
      <AutoFinishedNote />

      {settings.outbox.map((o) => (
        <LinkCard key={o.id} className="notice hand-over" icon="qr" title={`${o.data.to}'s workout is waiting`} sub="Show the code to their phone" onClick={() => go('home', 'send', o.id)} />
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

      <CoachNote />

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
    <section className="card notice auto-finished" role="status">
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
              openTab('progress', 'workout', note.workoutId!);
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

// From the coach, only what's for your next workout: a test set to add (the
// same card as in Progress → Coach, its explanation behind a "?"), and the
// way in to Coach, with how many other tips there are.
function CoachNote() {
  const report = useCoachReport();
  if (!report) return null;
  const test = report.tips.find((t) => t.kind === 'test');
  const others = report.tips.length - (test ? 1 : 0);
  const open = () => {
    setSessionState('progress.coach', true); // Progress opens on its Coach page
    openTab('progress');
  };
  return (
    <>
      {test && <CoachTip tip={test} short />}
      <LinkCard
        icon="coach"
        title="Coach"
        badge={others > 0 && <span className="count-pill">{others}</span>}
        sub={others === 0 ? "Tests, what's going well, tips" : others === 1 ? 'A tip for your plan' : `${others} tips for your plan`}
        onClick={open}
      />
    </>
  );
}
