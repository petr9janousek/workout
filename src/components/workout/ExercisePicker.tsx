import { useState } from 'react';
import Icon from '../ui/Icon.tsx';
import CreateExercise from './CreateExercise.tsx';
import ExerciseLabel from './ExerciseLabel.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { typeOf, guessType, nameMatches } from '../../model/exercises.ts';
import { musclesOf, guessMuscles } from '../../model/muscles.ts';
import { knownToAdd, isKnownName } from '../../model/catalog.ts';
import type { Exercise } from '../../model/types.ts';

// One of your exercises as a row: tap to pick it.
const PickItem = ({ exercise: e, onPick }: { exercise: Exercise; onPick: (exercise: Exercise) => void }) => (
  <li>
    <button className="pick-item" onClick={() => onPick(e)}>
      <ExerciseLabel name={e.name} muscles={musclesOf(e)} type={typeOf(e)} />
    </button>
  </li>
);

// A full-screen list for choosing an exercise, with search: your exercises,
// then the ones the app knows (with a how-to, catalog.ts) that you don't
// have yet, added with one tap. If what you type is neither, you can create
// it and pick its type. Names match whatever the capitalisation or plural.
// suggestions + suggestionsTitle: shown first (e.g. alternatives when swapping).
export default function ExercisePicker({
  onPick,
  onClose,
  suggestions = [],
  suggestionsTitle,
  placeholder = 'Search or create exercise',
}: {
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
  suggestions?: Exercise[];
  suggestionsTitle?: string;
  placeholder?: string;
}) {
  const { exercises, actions } = useData();
  const [query, setQuery] = useState('');
  const q = query.trim();

  const matches = exercises.filter((e) => nameMatches(e.name, q)).sort((a, b) => a.name.localeCompare(b.name));
  const known = knownToAdd(q, exercises);

  return (
    <div className="sheet" role="dialog" aria-label="Choose exercise">
      <div className="sheet-header">
        <input
          className="search"
          autoFocus={!suggestions.length}
          placeholder={placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button className="icon-btn" onClick={onClose} aria-label="Close">
          <Icon name="close" />
        </button>
      </div>

      <div className="sheet-body">
        {!q && suggestions.length > 0 && (
          <>
            <h3 className="subhead">{suggestionsTitle}</h3>
            <ul className="pick-list suggestions">
              {suggestions.map((e) => <PickItem key={e.id} exercise={e} onPick={onPick} />)}
            </ul>
            <h3 className="subhead">All exercises</h3>
          </>
        )}
        <ul className="pick-list">
          {matches.map((e) => <PickItem key={e.id} exercise={e} onPick={onPick} />)}
        </ul>
        {known.length > 0 && (
          <>
            <h3 className="subhead">Add from the app, with how-to</h3>
            <ul className="pick-list">
              {known.map((name) => (
                <li key={name}>
                  <button className="pick-item" onClick={() => onPick(actions.addExercise(name, guessType(name)))}>
                    <ExerciseLabel name={name} muscles={guessMuscles(name)} type={guessType(name)} icon={<Icon name="plus" size={16} />} />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        {q && !isKnownName(q, exercises) && (
          <div className="pick-create">
            <CreateExercise name={query} onCreated={onPick} />
          </div>
        )}
      </div>
    </div>
  );
}
