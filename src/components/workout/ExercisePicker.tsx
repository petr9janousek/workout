import { useState } from 'react';
import type { ComponentProps } from 'react';
import ExerciseFinder from './ExerciseFinder.tsx';
import { useData } from '../../data/DataProvider.tsx';

// Choosing an exercise (Add exercise, Swap): the list of exercises
// (ExerciseFinder) over the whole screen. The filter starts at All.
// The one you pick becomes yours, if it was only the app's so far.
export default function ExercisePicker({ onPick, ...props }: Pick<ComponentProps<typeof ExerciseFinder>, 'onPick' | 'suggestions' | 'suggestionsTitle' | 'placeholder'> & { onClose: () => void }) {
  const { actions } = useData();
  const [muscle, setMuscle] = useState<string | null>(null);
  return (
    <div className="sheet" role="dialog" aria-label="Choose exercise">
      <ExerciseFinder {...props} onPick={(exercise) => onPick(actions.keepExercise(exercise))} muscle={muscle} onMuscle={setMuscle} />
    </div>
  );
}
