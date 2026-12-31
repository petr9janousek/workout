import type { ReactNode } from 'react';
import ExercisePicture from './ExercisePicture.tsx';
import { typeTag } from '../../model/exercises.ts';
import { muscleLine } from '../../model/muscles.ts';
import type { ExerciseType, Muscles } from '../../model/types.ts';

// An exercise as a list row's content (ExerciseFinder): its picture, its
// name with its muscles under it, then on the right a tag for any type but
// weight × reps ("Timed") and `meta` (e.g. how often it was done).
// alsoCalled: another name of it, shown instead of the muscles (a search
// found it by that name).
export default function ExerciseLabel({ name, muscles, type, meta, alsoCalled }: { name: string; muscles: Muscles; type: ExerciseType; meta?: ReactNode; alsoCalled?: string | null }) {
  const tag = typeTag(type);
  return (
    <>
      <ExercisePicture name={name} muscles={muscles} />
      <span className="row-text">
        <strong>{name}</strong>
        <span className="muted">{alsoCalled ? `Also called ${alsoCalled}` : muscleLine(muscles) || 'No muscles set'}</span>
      </span>
      <span className="row-meta">
        {tag && <span className="tag">{tag}</span>}
        {meta}
      </span>
    </>
  );
}
