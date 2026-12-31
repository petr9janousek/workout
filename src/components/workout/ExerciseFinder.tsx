import { useState } from 'react';
import type { ReactNode } from 'react';
import Icon from '../ui/Icon.tsx';
import CreateExercise from './CreateExercise.tsx';
import ExerciseLabel from './ExerciseLabel.tsx';
import HowTo from './HowTo.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { findExercises, typeOf, guessType } from '../../model/exercises.ts';
import { knownToAdd, isKnownName } from '../../model/catalog.ts';
import { foundAs } from '../../model/names.ts';
import { MUSCLES, musclesOf, muscleLabel, guessMuscles } from '../../model/muscles.ts';
import { recentSessions } from '../../model/workouts.ts';
import { MOVES, doseOf } from '../../model/warmup.ts';
import { count } from '../../model/format.ts';
import type { Move } from '../../model/warmup.ts';
import type { Exercise } from '../../model/types.ts';

// The list of exercises, used by Plans → Exercises (ExerciseLibrary) and by
// Add exercise / Swap (ExercisePicker): a search, a filter by muscle, your
// exercises, then the ones the app knows (catalog.ts) and you don't have yet
// (one tap adds it, ⓘ shows the how-to first), and Create for a new name.
// muscle, onMuscle: the chosen filter: a muscle, 'moves' or null (all).
// onPick(exercise): a row was tapped.
// onOpenMove(id): also list the warm-up moves and stretches, opened with this.
// onClose: a close button next to the search, and an ⓘ on your exercises too
//   (without it, a tap opens the exercise's page anyway).
// suggestions + suggestionsTitle: shown first (e.g. alternatives when swapping).
export default function ExerciseFinder({
  muscle,
  onMuscle,
  onPick,
  onOpenMove,
  onClose,
  suggestions = [],
  suggestionsTitle,
  placeholder = 'Search, or type a new exercise',
}: {
  muscle: string | null;
  onMuscle: (muscle: string | null) => void;
  onPick: (exercise: Exercise) => void;
  onOpenMove?: (id: string) => void;
  onClose?: () => void;
  suggestions?: Exercise[];
  suggestionsTitle?: string;
  placeholder?: string;
}) {
  const { exercises, workouts, actions } = useData();
  const [query, setQuery] = useState('');
  const [explained, setExplained] = useState<string | null>(null); // the row whose how-to is open

  // "Warm-up & stretch" is a filter too: the moves of warmup.ts, which are
  // ticked off in a workout, not logged. A search also finds them.
  const moving = muscle === 'moves';
  const q = query.trim().toLowerCase();
  const list = moving ? [] : findExercises(exercises, { query, muscle, musclesOf });
  const moves = onOpenMove && (moving || (q && !muscle)) ? MOVES.filter((m) => m.name.toLowerCase().includes(q)) : [];
  const known = moving ? [] : knownToAdd(query, exercises, { muscle });
  const exists = isKnownName(query, exercises) || (onOpenMove && MOVES.some((m) => m.name.toLowerCase() === q));
  const suggesting = !q && !muscle && suggestions.length > 0;
  const filters: { id: string | null; label: string }[] = [{ id: null, label: 'All' }, ...(onOpenMove ? [{ id: 'moves', label: 'Warm-up & stretch' }] : []), ...MUSCLES];

  // The other name a search found it by, if not its own.
  const alsoCalled = (name: string) => {
    const found = foundAs(name, query);
    return found === name ? null : found;
  };

  // One row: what a tap does, and an ⓘ that opens the how-to under it.
  const row = (key: string, name: string, onTap: () => void, label: ReactNode, withInfo: boolean) => {
    const open = explained === key;
    return (
      <li key={key}>
        <div className={open ? 'finder-row open' : 'finder-row'}>
          <button className="finder-item" onClick={onTap}>
            {label}
          </button>
          {withInfo && (
            <button className="icon-btn subtle small" onClick={() => setExplained(open ? null : key)} aria-expanded={open} aria-label={`How to do ${name}`}>
              <Icon name="info" size={18} />
            </button>
          )}
        </div>
        {open && <HowTo exercise={{ name }} />}
      </li>
    );
  };

  const yourRow = (e: Exercise, group = '') => {
    const sessions = recentSessions(workouts, e.id, null, 999).length;
    const label = (
      <>
        <ExerciseLabel name={e.name} muscles={musclesOf(e)} type={typeOf(e)} alsoCalled={alsoCalled(e.name)} meta={sessions > 0 && <span className="muted small">{sessions}×</span>} />
        {!onClose && <Icon name="chevron" size={16} />}
      </>
    );
    return row(group + e.id, e.name, () => onPick(e), label, Boolean(onClose));
  };

  const knownRow = (name: string) => {
    const label = (
      <>
        <ExerciseLabel name={name} muscles={guessMuscles(name)} type={guessType(name)} alsoCalled={alsoCalled(name)} />
        <Icon name="plus" size={16} />
      </>
    );
    return row(name, name, () => onPick(actions.addExercise(name, guessType(name))), label, true);
  };

  return (
    <>
      <div className="finder-top">
        <div className="finder-search">
          <input
            className="search exercise-search"
            autoFocus={Boolean(onClose) && !suggestions.length}
            placeholder={placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search exercises"
          />
          {onClose && (
            <button className="icon-btn" onClick={onClose} aria-label="Close">
              <Icon name="close" />
            </button>
          )}
        </div>
        <div className="filter-row" role="radiogroup" aria-label="Filter by muscle">
          {filters.map((f) => (
            <button key={f.id ?? 'all'} role="radio" aria-checked={muscle === f.id} className={muscle === f.id ? 'chip active' : 'chip'} onClick={() => onMuscle(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="finder-results">
        {suggesting && (
          <>
            <h3 className="subhead">{suggestionsTitle}</h3>
            <ul className="finder-list">{suggestions.map((e) => yourRow(e, 'suggested-'))}</ul>
            <h3 className="subhead">All exercises</h3>
          </>
        )}
        {moving ? (
          <p className="muted small">For the checklists at the start and end of a workout (Settings → Warm-up, Stretching).</p>
        ) : (
          !suggesting &&
          list.length > 0 && (
            <p className="muted small">
              {count(list.length, 'exercise')}
              {muscle && ` for ${muscleLabel(muscle).toLowerCase()}, main ones first`}
            </p>
          )
        )}
        <ul className="finder-list">{list.map((e) => yourRow(e))}</ul>

        {known.length > 0 && (
          <section className="move-group">
            <h3 className="subhead">{q ? 'Add from the app' : `More from the app (${known.length}), tap to add`}</h3>
            <ul className="finder-list">{known.map(knownRow)}</ul>
          </section>
        )}
        {q && !exists && <CreateExercise name={query} onCreated={onPick} />}
        {onOpenMove && moves.length > 0 && <MoveList moves={moves} titled={!moving} onOpen={onOpenMove} />}
      </div>
    </>
  );
}

// Warm-up moves and stretches, in two groups.
// titled: with a heading on top (under the search results).
function MoveList({ moves, titled, onOpen }: { moves: Move[]; titled: boolean; onOpen: (id: string) => void }) {
  const groups = ([
    ['Warm-up', moves.filter((m) => m.kind !== 'stretch')],
    ['Stretching', moves.filter((m) => m.kind === 'stretch')],
  ] as [string, Move[]][]).filter(([, list]) => list.length);
  return (
    <>
      {titled && <h2 className="section-title">Warm-up &amp; stretch</h2>}
      {groups.map(([title, list]) => (
        <section key={title} className="move-group">
          <h3 className="subhead">{title}</h3>
          <ul className="finder-list">
            {list.map((m) => (
              <li key={m.id}>
                <button className="finder-item" onClick={() => onOpen(m.id)}>
                  <span className="row-text">
                    <strong>{m.name}</strong>
                    <span className="muted">{m.muscles.map(muscleLabel).join(', ') || 'The whole body'}</span>
                  </span>
                  <span className="row-meta">
                    <span className="tag">{doseOf(m)}</span>
                  </span>
                  <Icon name="chevron" size={16} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
