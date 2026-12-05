import { useState } from 'react';
import Icon from '../../components/ui/Icon.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { putOff } from '../../model/coach.js';
import { formatNumber, shortWhen } from '../../model/format.js';

// The Coach page in Plans: tips from your plan and your training (coach.js),
// what you applied (with a way back), what tests showed, and what's going
// well. Nothing changes until a button is tapped; "Not now" hides a tip for
// 4 weeks. Hidden altogether with Settings → Coach.
// report: coachReport(…), worked out by PlansHome (it also counts the tips).

const TIP_ICONS = { stuck: 'progress', volume: 'plans', rpe: 'info', test: 'test' };
const percent = (change) => `${change > 0 ? '+' : '−'}${Math.round(Math.abs(change) * 100)}%`;

export default function CoachView({ report }) {
  const { settings, actions } = useData();
  const [applied, setApplied] = useState(null); // the title of the tip just applied
  const { plan, tips, planned, results, goingWell } = report;

  // A change from coach.js: a whole plan, an exercise's fields or a setting.
  function apply(change) {
    if (change.plan) actions.savePlan(change.plan);
    if (change.exercise) actions.updateExercise(change.exercise.id, change.exercise.changes);
    if (change.setting) actions.setSetting(change.setting.key, change.setting.value);
  }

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
        <section className="card coach-empty">
          <h3>Nothing to change right now</h3>
          <p className="muted small">
            The coach keeps an eye on your plan and your last 8 weeks: exercises that stop improving, the sets a week for each
            muscle, and when a test set would help. New tips show up here.
            {!plan && ' Make one of your plans active for tips on it.'}
          </p>
        </section>
      )}

      {tips.map((tip) => (
        <section key={tip.id} className={`card coach-tip ${tip.kind}`}>
          <h3>
            <Icon name={TIP_ICONS[tip.kind]} size={18} /> {tip.title}
          </h3>
          <p className="small">{tip.text}</p>
          <div className="coach-tip-actions">
            <button
              className="btn btn-primary btn-small"
              onClick={() => {
                apply(tip.apply.change);
                setApplied(tip.title);
              }}
            >
              {tip.apply.label}
            </button>
            <button className="btn-text small-link muted" onClick={() => apply(putOff(settings, tip.id))}>
              Not now
            </button>
          </div>
        </section>
      ))}

      {planned.length > 0 && (
        <>
          <h2 className="section-title">Applied</h2>
          <section className="card coach-list">
            {planned.map((p) => (
              <div key={p.id} className="coach-row">
                <span className="small">{p.text}</span>
                <button className="btn-text small-link" onClick={() => apply(p.undo.change)}>
                  {p.undo.label}
                </button>
              </div>
            ))}
          </section>
        </>
      )}

      {results.length > 0 && (
        <>
          <h2 className="section-title">Tests</h2>
          <section className="card coach-list">
            {results.map((r) => (
              <div key={`${r.exerciseId}-${r.date}`} className="coach-row">
                <span className="coach-row-main">
                  <span>{r.name}</span>
                  <span className="muted small">
                    {shortWhen(r.date)} · {formatNumber(r.weight)} kg × {r.reps} · 1-rep max ≈ {formatNumber(Math.round(r.level))} kg
                  </span>
                </span>
                {r.change != null && <span className={r.change >= 0 ? 'coach-change up' : 'coach-change'}>{percent(r.change)}</span>}
              </div>
            ))}
          </section>
        </>
      )}

      {goingWell.length > 0 && (
        <>
          <h2 className="section-title">Going well</h2>
          <section className="card coach-list">
            {goingWell.map((g) => (
              <div key={g.name} className="coach-row">
                <span className="coach-row-main">
                  <span>{g.name}</span>
                  <span className="muted small">stronger since {shortWhen(g.since)}</span>
                </span>
                <span className="coach-change up">{percent(g.change)}</span>
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
