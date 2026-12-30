import { useState } from 'react';
import Icon from '../../components/ui/Icon.tsx';
import CardTitle, { HintButton } from '../../components/ui/CardTitle.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { putOff } from '../../model/coach.ts';
import { formatSet } from '../../model/sets.ts';
import { formatNumber, shortWhen, formatChange } from '../../model/format.ts';
import type { CoachChange, CoachReport, CoachTip as Tip } from '../../model/coach.ts';

// The Coach page in Progress: tips from your plan and your training (coach.js),
// what you applied (with a way back), what tests showed, and what's going
// well. Nothing changes until a button is tapped; "Not now" hides a tip for
// 4 weeks. Tests and Going well are always there (empty at first, saying
// what will show up); each part has a "?". Hidden with Settings → Coach.
// report: useCoachReport(), from ProgressScreen (it also counts the tips).

const TIP_ICONS: Record<Tip['kind'], string> = { stuck: 'progress', volume: 'plans', rpe: 'info', test: 'test' };

const TIPS_HINT =
  'Tips come when your training gives a reason: an exercise in your plan that stopped improving (4 weeks at other reps), ' +
  'a muscle with too few or too many sets a week, a test now and then, and your RPE when tests show it is off. ' +
  'They look at your active plan and your last 8 weeks.';
const TESTS_HINT =
  'A test is one set, once: as many reps as you can (or as long as you can hold) with good form. For weights, the max is ' +
  'an estimate of the most you could lift once, from the weight and reps. The % compares with your test before.';
const GOING_WELL_HINT =
  'The exercises whose level rose most in the last 8 weeks: your last 2 sessions against your first 2. Jumps over 40% are ' +
  'left out: that is usually finding the right weight, not getting stronger.';
const APPLIED_HINT = 'What you applied from tips and is still running. Each stops by itself, or tap Stop or Cancel.';

// A change from coach.js: a whole plan, an exercise's fields or a setting.
function useApply() {
  const { actions } = useData();
  return (change: CoachChange) => {
    if (change.plan) actions.savePlan(change.plan);
    if (change.exercise) actions.updateExercise(change.exercise.id, change.exercise.changes);
    if (change.setting) actions.setSetting(change.setting.key, change.setting.value);
  };
}

// One tip with its button and "Not now". short (Home's test set): the
// explanation behind a "?" instead of under the title.
export function CoachTip({ tip, onApplied, short = false }: { tip: Tip; onApplied?: () => void; short?: boolean }) {
  const { settings } = useData();
  const apply = useApply();
  const [why, setWhy] = useState(false);
  return (
    <section className={`card coach-tip ${tip.kind}`}>
      <div className="coach-tip-title">
        <h3>
          <Icon name={TIP_ICONS[tip.kind]} size={18} /> {tip.title}
        </h3>
        {short && <HintButton open={why} onToggle={() => setWhy(!why)} about={tip.title} />}
      </div>
      {(!short || why) && <p className={short ? 'hint-text' : 'small'}>{tip.text}</p>}
      <div className="coach-tip-actions">
        <button
          className="btn btn-primary btn-small"
          onClick={() => {
            apply(tip.apply.change);
            onApplied?.();
          }}
        >
          {tip.apply.label}
        </button>
        <button className="btn-text small-link muted" onClick={() => apply(putOff(settings, tip.id))}>
          Not now
        </button>
      </div>
    </section>
  );
}

export default function CoachView({ report }: { report: CoachReport }) {
  const [applied, setApplied] = useState<string | null>(null); // the title of the tip just applied
  const { plan, tips, planned, results, goingWell } = report;

  const apply = useApply();

  return (
    <div className="coach-view">
      {applied && (
        <p className="coach-applied small" role="status">
          <Icon name="check" size={16} /> Done: {applied}
        </p>
      )}

      {tips.length ? (
        <p className="muted small">From your plan and your training. Nothing changes until you tap a button.</p>
      ) : (
        <section className="card">
          <CardTitle title="No tips right now" hint={TIPS_HINT} />
          <p className="muted small coach-empty">
            Tips show up here as your training gives a reason. Keep logging your workouts.
            {!plan && ' Make one of your plans active for tips on it.'}
          </p>
        </section>
      )}

      {tips.map((tip) => (
        <CoachTip key={tip.id} tip={tip} onApplied={() => setApplied(tip.title)} />
      ))}

      {planned.length > 0 && (
        <section className="card coach-list">
          <CardTitle title="Applied" hint={APPLIED_HINT} />
          {planned.map((p) => (
            <div key={p.id} className="coach-row">
              <span className="small">{p.text}</span>
              <button className="btn-text small-link" onClick={() => apply(p.undo.change)}>
                {p.undo.label}
              </button>
            </div>
          ))}
        </section>
      )}

      <section className="card coach-list">
        <CardTitle title="Tests" hint={TESTS_HINT} />
        {results.length ? (
          results.map((r) => (
            <div key={`${r.exerciseId}-${r.date}`} className="coach-row">
              <span className="row-text">
                <strong>{r.name}</strong>
                <span className="muted">
                  {shortWhen(r.date)} · {formatSet(r.set, r.type)}
                  {r.type === 'weight' && ` · max ≈ ${formatNumber(Math.round(r.level))} kg`}
                </span>
              </span>
              {r.change != null && <span className={r.change >= 0 ? 'coach-change up' : 'coach-change'}>{formatChange(r.change)}</span>}
            </div>
          ))
        ) : (
          <p className="muted small coach-empty">No tests yet. Now and then a tip suggests one, and the results show here.</p>
        )}
      </section>

      <section className="card coach-list">
        <CardTitle title="Going well" hint={GOING_WELL_HINT} />
        {goingWell.length ? (
          goingWell.map((g) => (
            <div key={g.name} className="coach-row">
              <span className="row-text">
                <strong>{g.name}</strong>
                <span className="muted">stronger since {shortWhen(g.since)}</span>
              </span>
              <span className="coach-change up">{formatChange(g.change)}</span>
            </div>
          ))
        ) : (
          <p className="muted small coach-empty">Shows up once an exercise has 4 sessions in the last 8 weeks and is getting stronger.</p>
        )}
      </section>
    </div>
  );
}
