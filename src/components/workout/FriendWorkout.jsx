import WorkoutEditor from './WorkoutEditor.jsx';
import MovesCard from './MovesCard.jsx';
import MuscleCard from '../charts/MuscleCard.jsx';
import { workoutMuscleSets } from '../../model/muscles.js';
import { typeOf } from '../../model/exercises.js';
import { formatSet } from '../../model/sets.js';

// A linked friend's workout on your phone, from what their phone sent: the
// same parts as yours (inside DataOverride with their data), inside a
// disabled fieldset so nothing can be changed; the buttons for changing are
// hidden (CSS). On a record set, 🎉 cheers it.
// scope: their { settings, exercisesById } (together.js friendScope)
// cheered: ids of the sets you cheered; onCheer({ id, exercise, value })
export default function FriendWorkout({ workout, scope, cheered, onCheer }) {
  const nothing = () => {};
  const moves = (part) => <MovesCard part={part} workout={workout} onChange={nothing} settings={scope.settings} exercisesById={scope.exercisesById} />;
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
