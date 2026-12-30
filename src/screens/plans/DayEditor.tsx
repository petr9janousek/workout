import { Fragment, useState } from 'react';
import BackButton from '../../components/ui/BackButton.tsx';
import NotFound from '../../components/ui/NotFound.tsx';
import BodyMap from '../../components/charts/BodyMap.tsx';
import ExercisePicker from '../../components/workout/ExercisePicker.tsx';
import Icon from '../../components/ui/Icon.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { useStartWorkout } from '../../hooks/useStartWorkout.ts';
import { go, back } from '../../hooks/useRoute.ts';
import { updateDay, addItem, setItemSets, removeItem, moveItem, dayMuscleSets, dayLine } from '../../model/plans.ts';
import { exerciseName, typeOf, typeTag, findExercises } from '../../model/exercises.ts';
import { musclesOf, muscleLabel, muscleLine } from '../../model/muscles.ts';
import { restTarget } from '../../model/settings.ts';
import { ask } from '../../components/ui/Dialog.tsx';
import { partnerOf, linkWithNext, unlink } from '../../model/supersets.ts';
import type { Exercise, MuscleId, PlanDay } from '../../model/types.ts';

// Planning one day of a plan: which exercises, in which order, how many sets.
// No weights or reps here: those come from your history when you start the day.
// Supersets: a line along the pair with a "Superset" chip between the two.
// "Supersets" by the heading shows a link chip between every two exercises
// (tap to link them, tap "Superset" to undo); "Done" hides them again.
export default function DayEditor({ planId, dayId, picking }: { planId: string; dayId: string; picking: boolean }) {
  const { plans, exercises, exercisesById, settings, actions } = useData();
  const startWorkout = useStartWorkout();
  const plan = plans.find((p) => p.id === planId);
  const day = plan?.days.find((d) => d.id === dayId);
  const [name, setName] = useState(day?.name ?? '');
  const [muscle, setMuscle] = useState<MuscleId | null>(null); // tapped on the body: show ideas for it
  const [linking, setLinking] = useState(false); // the Supersets switch

  if (!plan || !day) {
    return <NotFound what="day" label="Plan" fallback={['plans', planId]} />;
  }

  const index = plan.days.indexOf(day);
  const change = (fn: (day: PlanDay) => PlanDay) => actions.savePlan(updateDay(plan, day.id, fn));

  function rename(text: string) {
    setName(text);
    if (text.trim()) change((d) => ({ ...d, name: text.trim() }));
  }

  const removeDay = async () => {
    if (!(await ask(`Remove “${day.name}” from the plan?`, { ok: 'Remove', danger: true }))) return;
    actions.savePlan({ ...plan, days: plan.days.filter((d) => d.id !== day.id) });
    back('plans', plan.id);
  };

  const start = () => startWorkout(() => actions.startPlanDay(plan, day));

  return (
    <div>
      <BackButton label={plan.name} fallback={['plans', plan.id]} />

      <div className="day-editor-head">
        <span className="plan-day-num">{index + 1}</span>
        <input className="day-name-input" value={name} onChange={(e) => rename(e.target.value)} aria-label="Day name" />
      </div>

      <section className="card day-summary">
        <BodyMap sets={dayMuscleSets(day, exercisesById)} onSelect={setMuscle}>
          {muscle && <Ideas muscle={muscle} exercises={exercises} day={day} onAdd={(e) => change((d) => addItem(d, e.id))} />}
        </BodyMap>
      </section>

      <div className="section-title-row">
        <h2 className="section-title">
          Exercises{' '}
          <span className="muted small">
            · {dayLine(day, restTarget(settings), false)}
          </span>
        </h2>
        {day.items.length > 1 && (
          <button className={linking ? 'chip small active' : 'chip small'} onClick={() => setLinking(!linking)} aria-pressed={linking}>
            <Icon name="link" size={15} /> {linking ? 'Done' : 'Supersets'}
          </button>
        )}
      </div>
      {linking && day.items.length > 1 && (
        <p className="hint-text superset-tip">
          Tap <Icon name="link" size={14} /> between two exercises to do them as a superset: back to back, resting after both.
        </p>
      )}
      {day.items.length === 0 && <p className="empty">Add the exercises for this day. Weights and reps come later, at the gym.</p>}
      <ul className="plan-items">
        {day.items.map((item, i) => {
          const exercise = exercisesById.get(item.exerciseId);
          const tag = typeTag(typeOf(exercise));
          const paired = partnerOf(day.items, i) >= 0;
          const withBefore = i > 0 && partnerOf(day.items, i) === i - 1;
          return (
            <Fragment key={`${item.exerciseId}-${i}`}>
            {i > 0 && (withBefore || linking) && (
              <li className="superset-gap">
                {!linking ? (
                  <span className="superset-chip on"><Icon name="link" size={14} /> Superset</span>
                ) : withBefore ? (
                  <button className="superset-chip on" onClick={() => change((d) => ({ ...d, items: unlink(d.items, i) }))} aria-label={`Undo the superset of ${exerciseName(exercisesById.get(day.items[i - 1].exerciseId))} and ${exerciseName(exercise)}`}>
                    <Icon name="link" size={14} /> Superset
                  </button>
                ) : (
                  <button className="superset-chip" onClick={() => change((d) => ({ ...d, items: linkWithNext(d.items, i - 1) }))} aria-label={`Superset ${exerciseName(exercisesById.get(day.items[i - 1].exerciseId))} with ${exerciseName(exercise)}`}>
                    <Icon name="link" size={14} />
                  </button>
                )}
              </li>
            )}
            <li className={paired ? 'plan-item in-superset' : 'plan-item'}>
              <div className="plan-item-order">
                <button className="icon-btn subtle small" disabled={i === 0} onClick={() => change((d) => moveItem(d, i, -1))} aria-label="Move up">
                  <Icon name="up" size={16} />
                </button>
                <button className="icon-btn subtle small" disabled={i === day.items.length - 1} onClick={() => change((d) => moveItem(d, i, 1))} aria-label="Move down">
                  <Icon name="down" size={16} />
                </button>
              </div>
              <div className="plan-item-name row-text">
                <strong>{exerciseName(exercise)}</strong>
                <span className="muted">{muscleLine(musclesOf(exercise)) || 'No muscles set'}</span>
                {(tag || item.extra) && (
                  <span className="plan-item-tags">
                    {tag && <span className="tag">{tag}</span>}
                    {item.extra && <span className="badge info">Healthy extra</span>}
                  </span>
                )}
              </div>
              <div className="stepper" aria-label={`${exerciseName(exercise)} sets`}>
                <button onClick={() => change((d) => setItemSets(d, i, item.sets - 1))} aria-label="One set less">−</button>
                <span>{item.sets}</span>
                <button onClick={() => change((d) => setItemSets(d, i, item.sets + 1))} aria-label="One set more">+</button>
              </div>
              <button className="icon-btn subtle small" onClick={() => change((d) => removeItem(d, i))} aria-label={`Remove ${exerciseName(exercise)}`}>
                <Icon name="close" size={16} />
              </button>
            </li>
            </Fragment>
          );
        })}
      </ul>

      <button className="btn btn-secondary btn-wide" onClick={() => go('plans', plan.id, day.id, 'add')}>
        <Icon name="plus" size={18} /> Add exercise
      </button>

      <div className="actions">
        {day.items.length > 0 && (
          <button className="btn btn-primary btn-wide" onClick={start}>Start {day.name} now</button>
        )}
        <button className="btn btn-danger-ghost btn-wide" onClick={removeDay}>Remove this day</button>
      </div>

      {picking && (
        <ExercisePicker
          onPick={(exercise) => {
            change((d) => addItem(d, exercise.id));
            back('plans', plan.id, day.id);
          }}
          onClose={() => back('plans', plan.id, day.id)}
        />
      )}
    </div>
  );
}

// A few exercises for the muscle tapped on the body, main movers first,
// leaving out the ones the day already has. Tap one to add it (3 sets).
function Ideas({ muscle, exercises, day, onAdd }: { muscle: MuscleId; exercises: Exercise[]; day: PlanDay; onAdd: (exercise: Exercise) => void }) {
  const inDay = new Set(day.items.map((i) => i.exerciseId));
  const ideas = findExercises(exercises, { muscle, musclesOf })
    .filter((e) => !inDay.has(e.id))
    .slice(0, 4);
  if (!ideas.length) return <p className="muted small center">Every exercise for {muscleLabel(muscle).toLowerCase()} is already in this day.</p>;
  return (
    <div className="muscle-ideas">
      <span className="small muted">Ideas for {muscleLabel(muscle).toLowerCase()}:</span>
      <div className="chips">
        {ideas.map((e) => (
          <button key={e.id} className="chip" onClick={() => onAdd(e)}>
            + {e.name}
          </button>
        ))}
      </div>
    </div>
  );
}
