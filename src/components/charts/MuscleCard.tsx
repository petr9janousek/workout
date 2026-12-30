import BodyMap from './BodyMap.tsx';
import Icon from '../ui/Icon.tsx';
import CardTitle from '../ui/CardTitle.tsx';
import { useRemembered } from '../../hooks/useRemembered.ts';
import type { ComponentProps, ReactNode } from 'react';
import type { Muscles, Settings } from '../../model/types.ts';

// A card with the body map that can be folded away (tap the title).
// Folded or not is remembered on this phone, separately for each `id`.
// note: the explanation behind the "?". body: whose drawing (a friend's).
export default function MuscleCard({
  id,
  title,
  sets,
  scale,
  note,
  body,
}: {
  id: string;
  title: ReactNode;
  sets: Muscles;
  scale?: ComponentProps<typeof BodyMap>['scale'];
  note?: ReactNode;
  body?: Settings['body'];
}) {
  const [open, setOpen] = useRemembered(`muscleCard.${id}.open`, true);

  return (
    <section className="card muscle-card">
      <CardTitle
        title={title}
        hint={note}
        onTitleClick={() => setOpen(!open)}
        expanded={open}
        after={
          <span className={open ? 'chevron open' : 'chevron'}>
            <Icon name="chevron" size={18} />
          </span>
        }
      />
      {open && <BodyMap sets={sets} scale={scale} body={body} />}
    </section>
  );
}
