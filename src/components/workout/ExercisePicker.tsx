import { useState } from 'react';
import type { ComponentProps } from 'react';
import ExerciseFinder from './ExerciseFinder.tsx';

// Choosing an exercise (Add exercise, Swap): the list of exercises
// (ExerciseFinder) over the whole screen. The filter starts at All.
export default function ExercisePicker(props: Pick<ComponentProps<typeof ExerciseFinder>, 'onPick' | 'suggestions' | 'suggestionsTitle' | 'placeholder'> & { onClose: () => void }) {
  const [muscle, setMuscle] = useState<string | null>(null);
  return (
    <div className="sheet" role="dialog" aria-label="Choose exercise">
      <ExerciseFinder {...props} muscle={muscle} onMuscle={setMuscle} />
    </div>
  );
}
