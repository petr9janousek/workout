import type { ComponentProps } from 'react';
import BackButton from './BackButton.tsx';

// A page whose plan, day, exercise or workout was deleted (or an old link).
// what: 'plan', 'exercise'… The rest goes to BackButton.
export default function NotFound({ what, ...back }: { what: string } & ComponentProps<typeof BackButton>) {
  return (
    <div>
      <BackButton {...back} />
      <p className="empty">This {what} doesn't exist any more.</p>
    </div>
  );
}
