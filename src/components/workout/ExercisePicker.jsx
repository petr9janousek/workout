import { useState } from 'react';
import Icon from '../ui/Icon.jsx';
import CreateExercise from './CreateExercise.jsx';
import { useData } from '../../data/DataProvider.jsx';
import { typeOf, guessType, nameMatches } from '../../model/exercises.js';
import { musclesOf, muscleLabel } from '../../model/muscles.js';
import { knownToAdd, isKnownName } from '../../model/catalog.js';

// "Lats / back, Biceps ½": main muscles, then helping ones.
const muscleSummary = (e) =>
  Object.entries(musclesOf(e))
    .sort((a, b) => b[1] - a[1])
    .map(([m, w]) => (w === 1 ? muscleLabel(m) : `${muscleLabel(m)} ½`))
    .join(', ');

const TYPE_TAGS = { reps: 'Bodyweight', time: 'Timed', assisted: 'Assisted ±' };

// A full-screen list for choosing an exercise, with search: your exercises,
// then the ones the app knows (with a how-to, catalog.js) that you don't
// have yet, added with one tap. If what you type is neither, you can create
// it and pick its type. Names match whatever the capitalisation or plural.
// suggestions + suggestionsTitle: shown first (e.g. alternatives when swapping).
export default function ExercisePicker({ onPick, onClose, suggestions = [], suggestionsTitle, placeholder = 'Search or create exercise' }) {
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
            <h3 className="pick-heading">{suggestionsTitle}</h3>
            <ul className="pick-list suggestions">
              {suggestions.map((e) => (
                <li key={e.id}>
                  <button className="pick-item" onClick={() => onPick(e)}>
                    <span>
                      {e.name}
                      <span className="muted small block">{muscleSummary(e)}</span>
                    </span>
                    {TYPE_TAGS[typeOf(e)] && <span className="tag">{TYPE_TAGS[typeOf(e)]}</span>}
                  </button>
                </li>
              ))}
            </ul>
            <h3 className="pick-heading">All exercises</h3>
          </>
        )}
        <ul className="pick-list">
          {matches.map((e) => (
            <li key={e.id}>
              <button className="pick-item" onClick={() => onPick(e)}>
                <span>{e.name}</span>
                {TYPE_TAGS[typeOf(e)] && <span className="tag">{TYPE_TAGS[typeOf(e)]}</span>}
              </button>
            </li>
          ))}
        </ul>
        {known.length > 0 && (
          <>
            <h3 className="pick-heading">Add from the app, with how-to</h3>
            <ul className="pick-list">
              {known.map((name) => (
                <li key={name}>
                  <button className="pick-item" onClick={() => onPick(actions.addExercise(name, guessType(name)))}>
                    <span>
                      <Icon name="plus" size={16} /> {name}
                      <span className="muted small block">{muscleSummary({ name })}</span>
                    </span>
                    {TYPE_TAGS[guessType(name)] && <span className="tag">{TYPE_TAGS[guessType(name)]}</span>}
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
