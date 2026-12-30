import { useRef, useState } from 'react';
import Icon from '../../components/ui/Icon.tsx';
import LinkCard from '../../components/ui/LinkCard.tsx';
import Tour from '../../components/ui/Tour.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { useStartWorkout } from '../../hooks/useStartWorkout.ts';
import { go } from '../../hooks/useRoute.ts';
import { finishedWorkouts } from '../../model/workouts.ts';
import { isActivity } from '../../model/activities.ts';
import { exerciseName } from '../../model/exercises.ts';
import { formatDate, count } from '../../model/format.ts';
import { readPlanFile } from '../../model/planFile.ts';
import type { ChangeEvent } from 'react';
import type { Workout } from '../../model/types.ts';

// The Plans tab: your plans (the active one marked), three ways to get a new
// one (ready-made, your own, a plan file someone sent you), and recent
// workouts to repeat.
// The walkthrough's part for this tab (Tour.tsx).
const PLANS_TOUR = [
  { target: '.screen .link-card', text: 'Your plans. Tap one to change its days and exercises, or to make it the one on Home.' },
  { target: '.plans-library', text: 'Ready-made plans for 2 to 6 days a week, with healthy extras for core, grip and balance.' },
  { target: '.plans-new', text: 'Or make your own: name it, then add exercises to each day.' },
  { target: '.plans-switch [data-value="exercises"]', text: 'Now tap Exercises, for every exercise and how to do it.', tap: true },
];

export default function PlanList() {
  const { plans, settings, actions } = useData();
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ''; // so choosing the same file again still works
    if (!file) return;
    try {
      const filePlan = readPlanFile(await file.text());
      const plan = actions.importPlan(filePlan);
      go('plans', plan.id);
    } catch (err) {
      setMessage((err as Error).message);
    }
  }

  return (
    <>
      <h2 className="section-title">My plans</h2>
      {plans.length === 0 && <p className="empty">No plans yet. Pick a ready-made one or make your own.</p>}
      {plans.map((plan) => (
        <LinkCard
          key={plan.id}
          title={plan.name}
          badge={plan.id === settings.activePlanId && <span className="badge">Active</span>}
          sub={`${count(plan.days.length, 'day')}: ${plan.days.map((d) => d.name).join(', ')}`}
          onClick={() => go('plans', plan.id)}
        />
      ))}

      <div className="actions">
        <button className="btn btn-primary btn-wide plans-library" onClick={() => go('plans', 'library')}>
          <Icon name="list" size={18} /> Ready-made plans
        </button>
        <button className="btn btn-secondary btn-wide plans-new" onClick={() => go('plans', 'new')}>
          <Icon name="plus" size={18} /> Make my own
        </button>
        <button className="btn-text small-link import-link" onClick={() => fileInput.current?.click()}>
          Import a plan file
        </button>
      </div>
      <input ref={fileInput} type="file" accept="application/json,.json,text/plain,.txt" hidden onChange={importFile} />
      {message && <p className="warning small">{message}</p>}
      <Tour id="plans" steps={PLANS_TOUR} />

      <RecentWorkouts />
    </>
  );
}

// Your last few gym workouts, to do again as they were (no plan needed).
function RecentWorkouts() {
  const { workouts, exercisesById, actions } = useData();
  const startWorkout = useStartWorkout();
  const recent = finishedWorkouts(workouts).filter((w) => !isActivity(w)).slice(0, 3);
  if (!recent.length) return null;
  const repeat = (workout: Workout) => startWorkout(() => actions.startWorkout(workout));

  return (
    <section className="recent">
      <h2 className="section-title">Repeat a recent workout</h2>
      {recent.map((w) => (
        <button key={w.id} className="card card-button" onClick={() => repeat(w)}>
          <span className="row-between">
            <strong>{w.name || 'Workout'}</strong>
            <span className="muted small">{formatDate(w.startedAt)}</span>
          </span>
          <span className="muted small">{w.entries.map((e) => exerciseName(exercisesById.get(e.exerciseId))).join(', ')}</span>
        </button>
      ))}
    </section>
  );
}
