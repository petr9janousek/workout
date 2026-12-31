import { useState } from 'react';
import BackButton from '../../components/ui/BackButton.tsx';
import NotFound from '../../components/ui/NotFound.tsx';
import ChipGroup from '../../components/ui/ChipGroup.tsx';
import MusclePicker from '../../components/charts/MusclePicker.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { back, openTab } from '../../hooks/useRoute.ts';
import { canDelete, exerciseById } from '../../model/catalog.ts';
import { EXERCISE_TYPES, typeOf } from '../../model/exercises.ts';
import { musclesOf } from '../../model/muscles.ts';
import { countWorkoutsWith, recentSessions } from '../../model/workouts.ts';
import { plansUsing } from '../../model/plans.ts';
import { formatNumber } from '../../model/format.ts';
import { weightStepFor } from '../../model/settings.ts';
import { ask, tell } from '../../components/ui/Dialog.tsx';
import type { Tab } from '../../hooks/useRoute.ts';
import type { Exercise } from '../../model/types.ts';

// Weight jumps an exercise can have of its own (null = like in Settings).
const OWN_STEPS: (number | null)[] = [null, 1, 1.25, 2, 2.5, 5];

// The fields you can edit. `muscles` undefined = guessed from the name.
const editable = (e: Exercise) => ({ name: e.name, type: typeOf(e), weightStep: e.weightStep ?? null, muscles: e.muscles });

// Changing one exercise: name, type, weight jump, the muscles it works (tap
// the body), and deleting it (only one of your own: the app's always stay in
// the list). Changes are a draft until you tap Save, so
// nothing changes by accident. base: the exercise page's address.
type Draft = ReturnType<typeof editable>;

export default function ExerciseEditor({ exerciseId, base }: { exerciseId: string; base: string[] }) {
  const { exercises, workouts, plans, settings, actions } = useData();
  const found = exerciseById(exerciseId, exercises);
  const [current, setDraft] = useState(() => (found ? editable(found) : null));

  if (!found || !current) {
    return <NotFound what="exercise" label="Back" fallback={[base[0]]} />;
  }
  const exercise = found;
  const draft = current;

  const update = (changes: Partial<Draft>) => setDraft((d) => ({ ...d!, ...changes }));
  const changed = JSON.stringify(draft) !== JSON.stringify(editable(exercise));
  const valid = draft.name.trim() !== '';
  const sessions = recentSessions(workouts, exercise.id, null, 999);
  const type = draft.type;
  const lastWeight = Math.max(0, ...(sessions[0]?.sets.map((s) => Math.abs(s.weight || 0)) || [0]));
  const generalStep = settings.weightStep === 'auto' ? `Auto${lastWeight ? ` (+${formatNumber(weightStepFor(lastWeight, settings))})` : ''}` : `+${formatNumber(settings.weightStep)}`;
  const inPlans = plansUsing(plans, exercise.id);

  function save() {
    actions.updateExercise(exercise.id, { ...draft, name: draft.name.trim() });
    back(...base);
  }

  async function remove() {
    const used = countWorkoutsWith(workouts, exercise.id);
    if (used) {
      await tell(`“${exercise.name}” is used in ${used} workout(s), so it can't be deleted. You can rename it instead.`);
      return;
    }
    if (inPlans.length) {
      await tell(`“${exercise.name}” is part of the plan “${inPlans[0].name}”. Remove it from the plan first.`);
      return;
    }
    if (!(await ask(`Delete “${exercise.name}”?`, { ok: 'Delete', danger: true }))) return;
    actions.deleteExercise(exercise.id);
    openTab(base[0] as Tab); // the page it came from is gone too
  }

  return (
    <div>
      <BackButton label={exercise.name} fallback={base} />
      <h1>Edit exercise</h1>

      <section className="card exercise-form">
        <label className="field">
          <span className="small">Name</span>
          <input className="search" value={draft.name} onChange={(e) => update({ name: e.target.value })} aria-label="Exercise name" />
        </label>
        <span className="small">How it's logged</span>
        <ChipGroup
          label="Exercise type"
          options={EXERCISE_TYPES.map((t) => ({ value: t.id, label: t.label }))}
          value={type}
          onChange={(type) => update({ type })}
        />
        {(type === 'weight' || type === 'assisted') && (
          <>
            <span className="small">Weight jump when you're ready to go up</span>
            <ChipGroup
              label="Weight jump"
              options={OWN_STEPS.map((step) => ({
                value: step,
                label: step == null ? `Like Settings: ${generalStep}` : `+${formatNumber(step)} kg`,
              }))}
              value={draft.weightStep}
              onChange={(weightStep) => update({ weightStep })}
            />
          </>
        )}
      </section>

      <section className="card">
        <h3>Muscles worked</h3>
        <MusclePicker muscles={musclesOf({ ...exercise, ...draft })} onChange={(muscles) => update({ muscles })} />
        {draft.muscles ? (
          <button className="btn-text small-link" onClick={() => update({ muscles: undefined })}>
            Reset to automatic (from the name)
          </button>
        ) : (
          <p className="muted small">Guessed from the name. Tap the body to change it.</p>
        )}
      </section>

      {canDelete(exercise, exercises) && (
        <div className="actions">
          <button className="btn btn-danger-ghost btn-wide" onClick={remove}>Delete exercise</button>
        </div>
      )}

      {changed && (
        <div className="save-bar">
          <button className="btn btn-secondary" onClick={() => back(...base)}>Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={!valid}>Save changes</button>
        </div>
      )}
    </div>
  );
}
