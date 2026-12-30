import type { ReactNode } from 'react';
import SwipePages from './SwipePages.tsx';
import type { Page } from './SwipePages.tsx';

// Several people's pages side by side, the same way everywhere: names on top
// (PeopleBar, one PersonChip each, in their colour) and the pages under
// them (PeoplePages): tap a name or swipe sideways. Used by a workout with
// training partners or a linked friend (ActiveWorkout) and by Progress with
// linked friends (ProgressScreen).
// person: { id, name, color, detail, waiting }
//   detail: the small line under the name ("12/18 sets", "2/3 this week")
//   waiting: spins, e.g. a friend invited and not there yet
export interface Person {
  id: string;
  name: string;
  color?: string;
  detail?: ReactNode;
  waiting?: boolean;
}

export function PeopleBar({ people, shown, onChoose, label = 'Whose page' }: { people: Person[]; shown: string; onChoose: (id: string) => void; label?: string }) {
  return (
    <div className="people" role="group" aria-label={label}>
      {people.map((p) => (
        <PersonChip key={p.id} person={p} on={shown === p.id} onClick={() => onChoose(p.id)} />
      ))}
    </div>
  );
}

function PersonChip({ person, on, onClick }: { person: Person; on: boolean; onClick: () => void }) {
  return (
    <button className={person.waiting ? 'person-chip waiting' : 'person-chip'} style={{ '--person': person.color }} aria-pressed={on} onClick={onClick}>
      <span className="person-chip-name">{person.name}</span>
      <span className="person-chip-totals">{person.detail}</span>
    </button>
  );
}

// Everyone's pages side by side (SwipePages); swipe sideways between them.
// shown: the person whose page is on screen; onSwipe(id) after a swipe.
// children(person): that person's page. stripe: a stripe in their colour down
// each page (a workout, where pages look alike; Progress's names say enough).
// more: pages after the people's (Progress's Coach): [{ id, label }], and
// children gets those too.
export function PeoplePages<P extends Person>({
  people,
  more = [],
  shown,
  onSwipe,
  label = (p) => `${p.name}'s page`,
  stripe = true,
  children,
}: {
  people: P[];
  more?: Page[];
  shown: string;
  onSwipe: (id: string) => void;
  label?: (person: P) => string;
  stripe?: boolean;
  children: (page: Page & Partial<P>) => ReactNode;
}) {
  const pages = [...people.map((p) => ({ ...p, label: label(p), className: 'person-page', style: { '--person': p.color } })), ...more] as (Page & Partial<P>)[];
  return (
    <SwipePages pages={pages} shown={shown} onSwipe={onSwipe} className={stripe ? 'people-pages' : 'people-pages plain'}>
      {children}
    </SwipePages>
  );
}
