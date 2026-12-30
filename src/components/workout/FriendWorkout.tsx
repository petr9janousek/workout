import WorkoutEditor from './WorkoutEditor.tsx';
import MovesCard from './MovesCard.tsx';
import MuscleCard from '../charts/MuscleCard.tsx';
import { workoutMuscleSets } from '../../model/muscles.ts';
import { typeOf } from '../../model/exercises.ts';
import { formatSet } from '../../model/sets.ts';
import type { friendScope } from '../../model/together.ts';
import type { Workout } from '../../model/types.ts';

export interface Cheer {
  id: string; // the set's
  exercise: string;
  value: string;
}

// A linked friend's workout on your phone, from what their phone sent: the
// same parts as yours (inside DataOverride with their data), inside a
// disabled fieldset so nothing can be changed; the buttons for changing are
// hidden (CSS). On a record set, 🎉 cheers it.
// scope: their { settings, exercisesById } (together.js friendScope)
// cheered: ids of the sets you cheered; onCheer({ id, exercise, value })
export default function FriendWorkout({
  workout,
  scope,
  cheered,
  onCheer,
}: {
  workout: Workout;
  scope: ReturnType<typeof friendScope>;
  cheered: Set<string>;
  onCheer: (cheer: Cheer) => void;
}) {
  const nothing = () => {};
  const moves = (part: 'warmup' | 'stretch') => <MovesCard part={part} workout={workout} onChange={nothing} settings={scope.settings} exercisesById={scope.exercisesById} />;
  return (
    <>
      <MuscleCard id="workout" title="Muscles worked" sets={workoutMuscleSets(workout, scope.exercisesById)} scale="workout" />
      <fieldset className="read-only" disabled>
        {moves('warmup')}
        <WorkoutEditor
          workout={workout}
          onChange={nothing}
          picking={false}
          onOpenPicker={nothing}
          onClosePicker={nothing}
          swapping={null}
          onCloseSwap={nothing}
          onOpenExercise={null}
          canOpen={() => false}
          keepSwap={null}
          cheer={{
            cheered,
            onCheer: (set, exercise) => onCheer({ id: set.id, exercise: exercise?.name || 'Exercise', value: formatSet(set, typeOf(exercise)) }),
          }}
        >
          {moves('stretch')}
        </WorkoutEditor>
      </fieldset>
    </>
  );
}
