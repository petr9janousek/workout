import { typeTag } from '../../model/exercises.ts';
import { muscleLine } from '../../model/muscles.ts';

// An exercise as a list row's content (the picker, Plans → Exercises): its
// name with its muscles under it, then on the right a tag for any type but
// weight × reps ("Timed") and `meta` (e.g. how often it was done).
// icon: in front of the name (the + on the app's exercises to add).
import type { ReactNode } from 'react';
import type { ExerciseType, Muscles } from '../../model/types.ts';

export default function ExerciseLabel({
  name,
  muscles,
  type,
  icon,
  meta,
}: {
  name: string;
  muscles: Muscles;
  type: ExerciseType;
  icon?: ReactNode;
  meta?: ReactNode;
}) {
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
