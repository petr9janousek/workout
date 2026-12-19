import SwipePages from './SwipePages.jsx';

// Several people's pages side by side, the same way everywhere: names on top
// (PeopleBar, one PersonChip each, in their colour) and the pages under
// them (PeoplePages): tap a name or swipe sideways. Used by a workout with
// training partners or a linked friend (ActiveWorkout) and by Progress with
// linked friends (ProgressScreen).
// person: { id, name, color, detail, waiting }
//   detail: the small line under the name ("12/18 sets", "2/3 this week")
//   waiting: spins, e.g. a friend invited and not there yet

export function PeopleBar({ people, shown, onChoose, label = 'Whose page' }) {
  return (
    <div className="people" role="group" aria-label={label}>
      {people.map((p) => (
        <PersonChip key={p.id} person={p} on={shown === p.id} onClick={() => onChoose(p.id)} />
      ))}
    </div>
  );
}

function PersonChip({ person, on, onClick }) {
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
export function PeoplePages({ people, more = [], shown, onSwipe, label = (p) => `${p.name}'s page`, stripe = true, children }) {
  const pages = [...people.map((p) => ({ ...p, label: label(p), className: 'person-page', style: { '--person': p.color } })), ...more];
  return (
    <SwipePages pages={pages} shown={shown} onSwipe={onSwipe} className={stripe ? 'people-pages' : 'people-pages plain'}>
      {children}
    </SwipePages>
  );
}
