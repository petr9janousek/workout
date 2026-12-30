import { useState } from 'react';
import Icon from '../ui/Icon.tsx';
import Suggestion from '../ui/Suggestion.tsx';
import SetRow from './SetRow.tsx';
import CoachLine, { TestLine } from './CoachLine.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { typeOf, exerciseName, startsNegative } from '../../model/exercises.ts';
import { nextSet, formatSetList, compareSets, asTarget, tickSet, planBelow, shown, val } from '../../model/sets.ts';
import { heavierFor, repRangeFor, HIGH_REPS, WAY_ABOVE } from '../../model/progression.ts';
import { settingsFor } from '../../model/settings.ts';
import { formatDate, formatNumber } from '../../model/format.ts';
import { recordSetIds } from '../../model/records.ts';
import type { Column } from './SetRow.tsx';
import type { SetLike } from '../../model/sets.ts';
import type { Entry, Exercise, ExerciseType, Session, WorkoutSet } from '../../model/types.ts';

// The input columns for each exercise type (besides set number, RPE and ✓).
const COLUMNS: Record<ExerciseType, Column[]> = {
  weight: [
    { field: 'weight', label: 'kg', decimal: true },
    { field: 'reps', label: 'Reps' },
  ],
  reps: [{ field: 'reps', label: 'Reps' }],
  assisted: [
    { field: 'weight', label: '± kg', decimal: true, signed: true },
    { field: 'reps', label: 'Reps' },
  ],
  time: [{ field: 'time', label: 'Sec' }],
};

// One exercise inside a workout: last time, the suggestion, and its sets.
// onChange(fn): fn gets the entry and returns the changed entry.
// earlier: every set of this exercise before this workout (for records).
// onSwap: offer other exercises for the same muscles (machine taken).
// onOpen: show how to do the exercise (the name becomes a button).
// onSuperset: pick an exercise of this workout to do with it (supersets.ts).
// Under the sets: Add set, then Note (opens below), Swap and Superset.
// swapNote: after a swap of a plan exercise, { from, onKeep } offers to keep
// it in the plan, and { kept: true } says it's done.
// lastNote: { date, note } from last time (lastNoteOf). The note icon opens
// it and today's (entry.note); a dot on it
// means there's one. All notes are on the exercise's page (notesOf).
export type SwapNote = { kept: true } | { kept?: false; from: string; onKeep: () => void };

export default function ExerciseCard({
  entry,
  exercise,
  last,
  lastNote,
  earlier = [],
  finished,
  onChange,
  onRemove,
  onSwap,
  onOpen,
  onSuperset,
  swapNote,
  onCheer = null,
  cheered = null,
}: {
  entry: Entry;
  exercise: Exercise | undefined; // undefined: deleted
  last: Session | null;
  lastNote: { date: string; note: string } | null;
  earlier?: SetLike[];
  finished: boolean;
  onChange: (change: (entry: Entry) => Entry) => void;
  onRemove: () => void;
  onSwap?: (() => void) | null;
  onOpen?: (() => void) | null;
  onSuperset?: (() => void) | null;
  swapNote?: SwapNote | null;
  onCheer?: ((set: WorkoutSet) => void) | null;
  cheered?: Set<string> | null;
}) {
  const { settings } = useData();
  const [dismissed, setDismissed] = useState<string | null>(null); // id of a too-light set whose hint was closed
  const [noteOpen, setNoteOpen] = useState(false);
  const [justTicked, setJustTicked] = useState<string | null>(null); // for the record firework (plays once)
  const hasNote = Boolean(entry.note?.trim() || lastNote);
  const type = typeOf(exercise);
  const name = exerciseName(exercise);
  const columns = COLUMNS[type];

  const gridTemplateColumns = [
    '30px',
    // the ± weight field also holds the sign button, so it gets more room
    ...columns.map((c) => (c.signed ? 'minmax(0, 1.4fr)' : 'minmax(0, 1fr)')),
    ...(settings.trackRpe ? ['minmax(0, 0.8fr)'] : []),
    '44px',
    onCheer ? '36px' : '28px', // 🎉 on a friend's page needs a little more than ✕
  ].join(' ');

  const setSets = (change: (sets: WorkoutSet[]) => WorkoutSet[]) => onChange((e) => ({ ...e, sets: change(e.sets) }));
  // Typing a value also plans it for the empty sets below (see planBelow).
  const updateSet = (id: string, changes: Partial<WorkoutSet>) =>
    setSets((sets) => {
      const i = sets.findIndex((s) => s.id === id);
      let next = sets.map((s) => (s.id === id ? { ...s, ...changes } : s));
      for (const [field, value] of Object.entries(changes)) next = planBelow(next, i, field, value as number | null);
      return next;
    });
  // Ticking takes the grey planned values; unticking keeps them as typed.
  const toggleDone = (set: WorkoutSet) => {
    setJustTicked(set.done ? null : set.id);
    setSets((sets) => sets.map((s) => (s.id !== set.id ? s : s.done ? { ...s, done: false, doneAt: null } : tickSet(s))));
  };
  const addSet = () => setSets((sets) => [...sets, nextSet(sets, finished)]);
  // "Not today" on the coach's test set: a normal set (planned like the set
  // before it); the test waits for the next workout.
  const skipTest = (id: string) =>
    setSets((sets) =>
      sets.map((s, i) => {
        if (s.id !== id) return s;
        const before = sets[i - 1] || s;
        return { ...s, test: false, target: { ...s.target, reps: shown(before, 'reps'), time: shown(before, 'time') } };
      }),
    );
  const removeSet = (id: string) => setSets((sets) => sets.filter((s) => s.id !== id));
  // "Same as last time" ('same') or back to the suggestion (null): the sets
  // not done yet get those values as their grey plan.
  const choose = (chosen: 'same' | null) =>
    onChange((e) => {
      const plan: SetLike[] = chosen === 'same' ? last!.sets : e.suggestion!.sets || last!.sets;
      const values = (i: number) => {
        const { weight = null, reps = null, time = null } = plan[i] || plan.at(-1)!;
        return { weight, reps, time };
      };
      return { ...e, suggestion: { ...e.suggestion!, chosen }, sets: e.sets.map((s, i) => (s.done ? s : asTarget({ ...s, ...values(i) }))) };
    });

  const { suggestion } = entry;
  // The set from last time to compare with (same position, or the last one).
  const previousSet = (i: number) => last && (last.sets[i] || last.sets[last.sets.length - 1]);
  const records = recordSetIds(entry.sets, earlier, type);
  const weighted = type === 'weight' || type === 'assisted';
  const tooLight = weighted && !finished ? tooLightSet(entry.sets, dismissed) : null;
  const [startReps] = repRangeFor(exercise, settings); // the heavier sets start at the bottom of the rep range
  const heavierWeight = tooLight && heavierFor(val(tooLight.weight), val(tooLight.reps), startReps, type, settingsFor(settings, exercise));
  const test = !finished && entry.sets.find((s) => s.test && !s.done); // the coach's test, still to do

  // The sets after the too-light one become plans at the heavier weight.
  function goHeavier() {
    setSets((sets) => {
      const after = sets.findIndex((s) => s.id === tooLight!.id);
      return sets.map((s, i) => (i > after && !s.done ? { ...s, weight: null, reps: null, target: { ...s.target, weight: heavierWeight, reps: s.test ? null : startReps } } : s));
    });
  }

  return (
    <section className="card exercise-card" data-exercise={name.toLowerCase()}>
      <header className="card-header">
        <h3>
          {onOpen ? (
            <button className="exercise-name-btn" onClick={onOpen} aria-label={`${name}: how to do it`}>
              {name} <Icon name="info" size={17} />
            </button>
          ) : (
            name
          )}
          {entry.extra && <span className="badge info">Healthy extra</span>}
        </h3>
        <span className="card-header-actions">
          <button className="icon-btn subtle" onClick={onRemove} aria-label={`Remove ${name}`}>
            <Icon name="trash" size={18} />
          </button>
        </span>
      </header>

      {swapNote && (
        <p className={swapNote.kept ? 'swap-note kept' : 'swap-note'}>
          {swapNote.kept ? (
            <>
              <Icon name="check" size={16} /> In your plan from now on
            </>
          ) : (
            <>
              <span>Instead of {swapNote.from} today.</span>
              <button className="btn-text small-link" onClick={swapNote.onKeep}>Keep in plan</button>
            </>
          )}
        </p>
      )}

      {exercise?.notes && <p className="exercise-notes-line">{exercise.notes}</p>}

      {finished
        ? last && (
            <p className="last-time">
              Last time ({formatDate(last.date)}): {formatSetList(last.sets, type)}
            </p>
          )
        : !(entry.sets.some((s) => s.done) && !suggestion) && (
            <CoachLine suggestion={suggestion} last={last} type={type} onChoose={choose} />
          )}
      {test && <TestLine index={entry.sets.indexOf(test) + 1} hold={type === 'time'} rpe={settings.trackRpe} onSkip={() => skipTest(test.id)} />}

      <div className="set-grid" style={{ gridTemplateColumns }}>
        <span className="set-head">Set</span>
        {columns.map((c) => (
          <span key={c.field} className="set-head">{c.label}</span>
        ))}
        {settings.trackRpe && <span className="set-head">RPE</span>}
        <span />
        <span />
        {entry.sets.map((set, i) => (
          <SetRow
            key={set.id}
            index={i + 1}
            set={set}
            columns={columns}
            showRpe={settings.trackRpe}
            defaultNegative={startsNegative(exercise)}
            trend={compareSets(set, previousSet(i), type)}
            record={records.has(set.id)}
            justTicked={justTicked === set.id}
            onChange={(changes) => updateSet(set.id, changes)}
            onToggle={() => toggleDone(set)}
            onRemove={() => removeSet(set.id)}
            cheer={onCheer && { done: Boolean(cheered?.has(set.id)), go: () => onCheer(set) }}
          />
        ))}
      </div>

      {tooLight && (
        <Suggestion
          suggestion={{
            kind: 'up',
            title: tooLight.target?.reps ? `${val(tooLight.reps)} reps, ${val(tooLight.reps) - tooLight.target.reps} more than planned` : `${val(tooLight.reps)} reps. Felt easy?`,
            text: `Go heavier for the next sets, about ${startReps} reps each?`,
          }}
        >
          <span className="hint-actions">
            <button className="btn-text small-link" onClick={goHeavier}>Use {formatNumber(heavierWeight)} kg</button>
            <button className="btn-text small-link muted" onClick={() => setDismissed(tooLight.id)}>No</button>
          </span>
        </Suggestion>
      )}

      <div className="card-foot">
        <button className="btn btn-ghost" onClick={addSet}>
          <Icon name="plus" size={16} /> Add set
        </button>
        <span className="card-foot-actions">
          <button className={hasNote ? 'foot-btn note-btn has-note' : 'foot-btn note-btn'} onClick={() => setNoteOpen(!noteOpen)} aria-expanded={noteOpen} aria-label={`Notes for ${name}`}>
            <Icon name="note" size={17} /> <span className="foot-label">Note</span>
          </button>
          {onSwap && !finished && !entry.sets.some((s) => s.done) && (
            <button className="foot-btn swap-btn" onClick={onSwap} aria-label={`Swap ${name} for another exercise`}>
              <Icon name="swap" size={17} /> <span className="foot-label">Swap</span>
            </button>
          )}
          {onSuperset && (
            <button className="foot-btn" onClick={onSuperset} aria-label={`Superset ${name} with another exercise`}>
              <Icon name="link" size={17} /> Superset
            </button>
          )}
        </span>
      </div>

      {noteOpen && (
        <div className="entry-note">
          {lastNote && (
            <p className="small">
              <span className="muted">Last time ({formatDate(lastNote.date)}):</span> {lastNote.note}
            </p>
          )}
          <textarea
            rows={2}
            value={entry.note || ''}
            placeholder="Note for next time: seat, grip, how it felt…"
            aria-label={`Today's note for ${name}`}
            onChange={(e) => onChange((en) => ({ ...en, note: e.target.value }))}
          />
        </div>
      )}
    </section>
  );
}

// The last ticked set that was much easier than planned (4+ reps over its
// plan, or 15+ reps when there was no plan), if sets after it are still to
// do at no more than its weight (so the hint goes away once they're heavier).
const wayAbove = (s: WorkoutSet) => (s.target?.reps ? val(s.reps) >= s.target.reps + WAY_ABOVE : val(s.reps) >= HIGH_REPS);
function tooLightSet(sets: WorkoutSet[], dismissed: string | null) {
  const i = sets.findLastIndex((s) => s.done && wayAbove(s));
  if (i < 0 || sets[i].id === dismissed) return null;
  const rest = sets.slice(i + 1).filter((s) => !s.done);
  return rest.length && rest.every((s) => val(shown(s, 'weight')) <= val(sets[i].weight)) ? sets[i] : null;
}
