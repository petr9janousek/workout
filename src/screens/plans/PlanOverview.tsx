import { useState } from 'react';
import BackButton from '../../components/ui/BackButton.tsx';
import NotFound from '../../components/ui/NotFound.tsx';
import BodyMap from '../../components/charts/BodyMap.tsx';
import MuscleCard from '../../components/charts/MuscleCard.tsx';
import Icon from '../../components/ui/Icon.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { go, switchTab, openTab } from '../../hooks/useRoute.ts';
import { dayMuscleSets, planMuscleSets, createDay, nextDayIndex, dayLine } from '../../model/plans.ts';
import { restTarget } from '../../model/settings.ts';
import { planToFile } from '../../model/planFile.ts';
import { shareFile } from '../../data/backup.ts';
import { MUSCLES } from '../../model/muscles.ts';
import { formatSets, keepLastWord } from '../../model/format.ts';
import { ask } from '../../components/ui/Dialog.tsx';

// Major muscles that should get some work every week (WHO: all major muscle groups).
const MAJOR = ['chest', 'lats', 'shoulders', 'quads', 'glutes', 'hamstrings'];

// One plan: its days in order, the muscles it trains in a week, and settings.
// justMade: right after choosing or making it: a note and Done (to Home).
export default function PlanOverview({ planId, justMade = false }: { planId: string; justMade?: boolean }) {
  const { plans, workouts, exercisesById, settings, actions } = useData();
  const found = plans.find((p) => p.id === planId);
  const [renaming, setRenaming] = useState(false);

  if (!found) {
    return <NotFound what="plan" label="Plans" to={['plans']} />;
  }
  const plan = found;

  const active = settings.activePlanId === plan.id;
  const weekly = planMuscleSets(plan, exercisesById);
  const missing = MAJOR.filter((m) => (weekly[m] || 0) < 3);
  const next = nextDayIndex(plan, workouts);

  function addDay() {
    const day = createDay(`Day ${plan.days.length + 1}`);
    actions.savePlan({ ...plan, days: [...plan.days, day] });
    go('plans', plan.id, day.id);
  }

  // Send the plan to someone (they import it in Plans). No workouts or weights.
  function share() {
    const slug = plan.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'plan';
    shareFile(planToFile(plan, exercisesById), `workout-plan-${slug}`, plan.name);
  }

  async function remove() {
    if (!(await ask(`Delete the plan “${plan.name}”? Your finished workouts stay in History.`, { ok: 'Delete', danger: true }))) return;
    actions.deletePlan(plan.id);
    switchTab('plans');
  }

  return (
    <div>
      <BackButton label="Plans" to={['plans']} />

      {renaming ? (
        <input
          className="search plan-rename"
          autoFocus
          defaultValue={plan.name}
          aria-label="Plan name"
          onBlur={(e) => {
            if (e.target.value.trim()) actions.savePlan({ ...plan, name: e.target.value.trim() });
            setRenaming(false);
          }}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
      ) : (
        <h1 className="plan-title" onClick={() => setRenaming(true)}>
          {plan.name}
        </h1>
      )}

      <div className="plan-actions">
        {active ? (
          <span className="badge big">Active plan</span>
        ) : (
          <button className="btn btn-primary" onClick={() => actions.setSetting('activePlanId', plan.id)}>
            Use this plan
          </button>
        )}
        <button className="btn-text small-link" onClick={() => setRenaming(true)}>Rename</button>
      </div>

      {justMade && (
        <section className="card notice plan-ready">
          <p>
            {plan.days.every((d) => d.items.length)
              ? 'Your plan is ready. Change anything below if you like; your next workout waits on Home.'
              : 'Now plan each day: tap a day below and add its exercises. Your next workout waits on Home.'}
          </p>
          <button className="btn btn-primary btn-wide" onClick={() => openTab('home')}>Done</button>
        </section>
      )}

      <h2 className="section-title">Days, in order</h2>
      <ol className="plan-days">
        {plan.days.map((day, i) => (
          <li key={day.id}>
            <button className={`card card-button plan-day${active && i === next ? ' next' : ''}`} onClick={() => go('plans', plan.id, day.id)}>
              <span className="plan-day-num">{i + 1}</span>
              <span className="plan-day-text">
                <span className="day-title small-title">
                  {keepLastWord(day.name)}
                  {active && i === next && <span className="badge">Next up</span>}
                </span>
                <span className="muted small">
                  {day.items.length
                    ? dayLine(day, restTarget(settings))
                    : 'Not planned yet'}
                </span>
              </span>
              <span className="plan-day-map">
                <BodyMap sets={dayMuscleSets(day, exercisesById)} compact />
              </span>
            </button>
          </li>
        ))}
      </ol>
      <button className="btn btn-ghost" onClick={addDay}>
        <Icon name="plus" size={16} /> Add a day
      </button>

      <MuscleCard
        id="plan-week"
        title="Planned sets per week"
        sets={weekly}
        scale="week"
        note="Every day of the plan done once. Research suggests roughly 10–20 sets per muscle a week for growth; fewer still keeps you strong and healthy."
      />
      {missing.length > 0 && plan.days.some((d) => d.items.length) && (
        <p className="warning small">
          Not much for: {missing.map((m) => MUSCLES.find((x) => x.id === m)!.label.toLowerCase()).join(', ')}
          {' '}({missing.map((m) => formatSets(weekly[m] || 0)).join(', ')} sets a week). Consider adding an exercise for them.
        </p>
      )}

      <div className="actions">
        <button className="btn btn-secondary btn-wide" onClick={share}>Share plan</button>
        <p className="muted small">
          Sends the plan as a file (to a partner, a trainee…). They import it in Plans. Your workouts and weights stay
          here.
        </p>
        <button className="btn btn-danger-ghost btn-wide" onClick={remove}>Delete plan</button>
      </div>
    </div>
  );
}
