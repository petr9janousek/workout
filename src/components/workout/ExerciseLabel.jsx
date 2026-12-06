import { typeTag } from '../../model/exercises.js';
import { muscleLine } from '../../model/muscles.js';

// An exercise as a list row's content (the picker, Plans → Exercises): its
// name with its muscles under it, then on the right a tag for any type but
// weight × reps ("Timed") and `meta` (e.g. how often it was done).
// icon: in front of the name (the + on the app's exercises to add).
export default function ExerciseLabel({ name, muscles, type, icon, meta }) {
  const tag = typeTag(type);
  return (
    <>
      <span className="row-text">
        <strong>
          {icon}
          {name}
        </strong>
        <span className="muted">{muscleLine(muscles) || 'No muscles set'}</span>
      </span>
      <span className="row-meta">
        {tag && <span className="tag">{tag}</span>}
        {meta}
      </span>
    </>
  );
}
