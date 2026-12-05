import { useEffect, useLayoutEffect, useRef } from 'react';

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

// Everyone's pages side by side; swipe sideways between them. The pages are
// as tall as the one on screen, so what follows sits right below it.
// shown: the person whose page is on screen; onSwipe(id) after a swipe.
// children(person): that person's page. stripe: a stripe in their colour down
// each page (a workout, where pages look alike; Progress's names say enough).
export function PeoplePages({ people, shown, onSwipe, label = (p) => `${p.name}'s page`, stripe = true, children }) {
  const box = useRef(null);
  const settle = useRef(null); // the timer that waits for a swipe to stop
  const index = Math.max(0, people.findIndex((p) => p.id === shown));
  useEffect(() => () => clearTimeout(settle.current), []);

  // Tapping a name (or opening the screen) brings that page into view.
  useEffect(() => {
    const el = box.current;
    const left = index * el.clientWidth;
    if (Math.abs(el.scrollLeft - left) > 2) el.scrollTo({ left, behavior: 'smooth' });
  }, [index]);

  // Height follows the page on screen, also when it grows.
  useLayoutEffect(() => {
    const el = box.current;
    const page = el.children[index];
    const fit = () => (el.style.height = `${page.offsetHeight}px`);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(page);
    return () => watch.disconnect();
  }, [index]);

  // After a swipe settles, the page on screen becomes the chosen one.
  function onScroll() {
    const el = box.current;
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const i = Math.round(el.scrollLeft / el.clientWidth);
      if (people[i] && i !== index) onSwipe(people[i].id);
    }, 120);
  }

  return (
    <div className={stripe ? 'people-pages' : 'people-pages plain'} ref={box} onScroll={onScroll}>
      {people.map((p) => (
        <section key={p.id} className="person-page" style={{ '--person': p.color }} aria-label={label(p)}>
          {children(p)}
        </section>
      ))}
    </div>
  );
}
