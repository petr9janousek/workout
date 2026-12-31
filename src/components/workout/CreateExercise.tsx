import Icon from '../ui/Icon.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { EXERCISE_TYPES, createExercise, guessType } from '../../model/exercises.ts';

// "Create “Wall sit” as: [Weight × reps] [Bodyweight reps] …"
// Shown when a search finds no exercise with that name. The guessed type is
// highlighted. onCreated(exercise) gets the new exercise.
import type { Exercise } from '../../model/types.ts';

export default function CreateExercise({ name, onCreated }: { name: string; onCreated: (exercise: Exercise) => void }) {
  const { actions } = useData();
  const guessed = guessType(name);

  return (
    <div className="create-box">
      <span className="create-title">
        <Icon name="plus" size={18} /> Create “{name.trim()}” as:
      </span>
      <div className="chips">
        {EXERCISE_TYPES.map((t) => (
          <button key={t.id} className={t.id === guessed ? 'chip active' : 'chip'} onClick={() => onCreated(actions.keepExercise(createExercise(name, t.id)))}>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
