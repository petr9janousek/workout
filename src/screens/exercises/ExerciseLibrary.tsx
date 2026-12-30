import { useState } from 'react';
import CreateExercise from '../../components/workout/CreateExercise.tsx';
import ExerciseLabel from '../../components/workout/ExerciseLabel.tsx';
import Icon from '../../components/ui/Icon.tsx';
import Tour from '../../components/ui/Tour.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { go } from '../../hooks/useRoute.ts';
import { useRemembered } from '../../hooks/useRemembered.ts';
import { findExercises, typeOf, guessType } from '../../model/exercises.ts';
import { knownToAdd, isKnownName } from '../../model/catalog.ts';
import { MUSCLES, musclesOf, muscleLabel, guessMuscles } from '../../model/muscles.ts';
import { recentSessions } from '../../model/workouts.ts';
import { MOVES, doseOf } from '../../model/warmup.ts';
import { count } from '../../model/format.ts';
import type { Move } from '../../model/warmup.ts';
import type { Exercise } from '../../model/types.ts';

// The walkthrough's last part (Tour.tsx).
const EXERCISES_TOUR = [
  { target: '.exercise-search', text: 'Find any exercise by name. A name that isn\u2019t here becomes a new exercise of your own.' },
  { target: '.filter-row', text: 'Or pick a muscle to see the exercises for it, the main ones first.' },
  { target: '.library-item', text: 'Tap an exercise for how to do it: three tips, the common mistake and a video. Your progress on it is one tap further.' },
  { target: '.tabbar .tab:nth-child(4)', text: 'Settings: your name, friends, rest time, how the suggestions work, and backups. Everything is only on this phone, so save a backup now and then.' },
  { target: '.tabbar .tab:nth-child(1)', text: "That's it. Your next workout waits on Home. In Settings you can show this walkthrough again." },
];

// Plans → Exercises (PlansHome): everything in the app, searchable and filterable by
// muscle. Tap an exercise to see how to do it and your progress. A search
// also offers the exercises the app knows that you don't have yet (catalog.ts;
// one tap adds it and opens its how-to), and a new name can be created.
export default function ExerciseLibrary() {
  const { exercises, workouts, actions } = useData();
  const [query, setQuery] = useState('');
  const [muscle, setMuscle] = useRemembered<string | null>('library.muscle', null); // a muscle, 'moves' or null (all)

  // "Warm-up & stretch" is a filter too: the moves of warmup.ts, which are
  // ticked off in a workout, not logged. A search also finds them.
  const moving = muscle === 'moves';
  const q = query.trim().toLowerCase();
  const list = moving ? [] : findExercises(exercises, { query, muscle, musclesOf });
  const moves = moving || (q && !muscle) ? MOVES.filter((m) => m.name.toLowerCase().includes(q)) : [];
  const known = moving ? [] : knownToAdd(query, exercises, { muscle });
  const exactMatch = MOVES.some((m) => m.name.toLowerCase() === q) || isKnownName(query, exercises);
  const open = (exercise: Exercise) => go('plans', 'exercise', exercise.id);

  return (
    <>
      <input className="search exercise-search" placeholder="Search, or type a new exercise" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search exercises" />

      <div className="filter-row" role="radiogroup" aria-label="Filter by muscle">
        {[{ id: null, label: 'All' }, { id: 'moves', label: 'Warm-up & stretch' }, ...MUSCLES].map((m: { id: string | null; label: string }) => (
          <button key={m.id ?? 'all'} role="radio" aria-checked={muscle === m.id} className={muscle === m.id ? 'chip active' : 'chip'} onClick={() => setMuscle(m.id)}>
            {m.label}
          </button>
        ))}
      </div>

      {moving ? (
        <p className="muted small">For the checklists at the start and end of a workout (Settings → Warm-up, Stretching).</p>
      ) : (
        <p className="muted small">
          {count(list.length, 'exercise')}
          {muscle && ` for ${muscleLabel(muscle).toLowerCase()}, main ones first`}
        </p>
      )}

      <ul className="library">
        {list.map((e) => {
          const sessions = recentSessions(workouts, e.id, null, 999).length;
          return (
            <li key={e.id}>
              <button className="library-item" onClick={() => open(e)}>
                <ExerciseLabel name={e.name} muscles={musclesOf(e)} type={typeOf(e)} meta={sessions > 0 && <span className="muted small">{sessions}×</span>} />
                <Icon name="chevron" size={16} />
              </button>
            </li>
          );
        })}
      </ul>

      {known.length > 0 && <KnownList names={known} onAdd={(name) => open(actions.addExercise(name, guessType(name)))} />}
      {query.trim() && !exactMatch && <CreateExercise name={query} onCreated={open} />}
      {moves.length > 0 && <MoveList moves={moves} titled={!moving} />}
      <Tour id="exercises" steps={EXERCISES_TOUR} />
    </>
  );
}

// The exercises the app knows that a search found and you don't have yet:
// tap one to add it (it opens on its how-to).
function KnownList({ names, onAdd }: { names: string[]; onAdd: (name: string) => void }) {
  return (
    <section className="move-group">
      <h3 className="subhead">Add from the app, with how-to</h3>
      <ul className="library">
        {names.map((name) => (
          <li key={name}>
            <button className="library-item" onClick={() => onAdd(name)}>
              <ExerciseLabel name={name} muscles={guessMuscles(name)} type={guessType(name)} />
              <Icon name="plus" size={16} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Warm-up moves and stretches, in two groups.
// titled: with a heading on top (under the search results).
function MoveList({ moves, titled }: { moves: Move[]; titled: boolean }) {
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
          <ul className="library">
            {list.map((m) => (
              <li key={m.id}>
                <button className="library-item" onClick={() => go('plans', 'move', m.id)}>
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
