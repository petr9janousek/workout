import { useNewEntry } from './WorkoutEditor.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { exercisesByName } from '../../model/exercises.ts';
import type { Exercise, ExercisesById, Workout } from '../../model/types.ts';

type Page = { name: string; workout: Workout; onChange: (workout: Workout) => void };

// On a training partner's page while it's empty: start with your exercises
// (found by name in hers, so her history plans them).
// partner, you: their pages ({ name, workout, onChange }); yours: your exercises by id.
export default function SameAsYou({ partner, you, yours }: { partner: Page; you: Pick<Page, 'name' | 'workout'>; yours: ExercisesById }) {
  const { exercises } = useData(); // hers, inside her page
  const newEntry = useNewEntry(partner.workout);
  if (partner.workout.entries.length || !you.workout.entries.length) return null;

  function add() {
    const hers = exercisesByName(exercises);
    const entries = you.workout.entries
      .map((e) => [hers.find(yours.get(e.exerciseId)?.name), e.sets.length] as const)
      .filter((pair): pair is readonly [Exercise, number] => Boolean(pair[0]))
      .map(([exercise, sets]) => newEntry(exercise, sets));
    partner.onChange({ ...partner.workout, entries });
  }

  return (
    <button className="btn btn-secondary btn-wide same-as-you" onClick={add}>
      Same exercises as {you.name === 'You' ? 'you' : you.name}
    </button>
  );
}
