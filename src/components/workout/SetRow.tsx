import Icon from '../ui/Icon.tsx';
import Firework from '../ui/Firework.tsx';
import { NumberInput, SignedInput } from '../ui/NumberInput.tsx';
import { formatNumber } from '../../model/format.ts';
import type { Field } from '../../model/sets.ts';
import type { WorkoutSet } from '../../model/types.ts';

// An input column of the set grid (ExerciseCard's COLUMNS).
export interface Column {
  field: Field;
  label: string;
  decimal?: boolean;
  signed?: boolean; // − / + for assistance or added weight
}

// A record set ticked in the last few seconds gets the firework.
const FRESH_MS = 4000;

// One set: number (with ▲▼ vs last time, or a trophy for a personal record),
// its values, RPE, ✓ and delete.
// It renders grid cells, so it must sit inside ExerciseCard's .set-grid.
// On a linked friend's page (cheer: { done, go }, see together.js) there's
// no delete: a record set has 🎉 there instead, to cheer it.
export default function SetRow({
  index,
  set,
  columns,
  showRpe,
  defaultNegative,
  trend,
  record,
  onChange,
  onToggle,
  onRemove,
  cheer = null,
}: {
  index: number;
  set: WorkoutSet;
  columns: Column[];
  showRpe: boolean;
  defaultNegative: boolean;
  trend: number;
  record: boolean;
  onChange: (changes: Partial<WorkoutSet>) => void;
  onToggle: () => void;
  onRemove: () => void;
  cheer?: { done: boolean; go: () => void } | null;
}) {
  const done = set.done ? 'done' : '';
  const label = (field: string) => `Set ${index} ${field}`;
  const fresh = record && set.doneAt && Date.now() - Date.parse(set.doneAt) < FRESH_MS;

  return (
    <>
      <span className={`set-num ${done}`}>
        {index}
        {record ? (
          <span className={`trophy${fresh ? ' fresh' : ''}`} title="Personal record" role="img" aria-label="Personal record">
            <Icon name="trophy" size={15} />
            {fresh && <Firework />}
          </span>
        ) : set.test ? (
          <span className="test-mark" title="Test: as many reps (or as long) as you can" role="img" aria-label="Test set">
            <Icon name="test" size={14} />
          </span>
        ) : (
          <>
            {trend > 0 && <span className="trend up" title="More than last time">▲</span>}
            {trend < 0 && <span className="trend down" title="Less than last time">▼</span>}
          </>
        )}
      </span>

      {/* An empty field shows the planned value in grey; ticking ✓ takes it.
          A test set's reps or time are as many / as long as you can: "max". */}
      {columns.map((c) => {
        const planned = set.target?.[c.field];
        const placeholder = planned != null ? formatNumber(planned) : set.test && (c.field === 'reps' || c.field === 'time') ? 'max' : '';
        const props = { value: set[c.field], onChange: (v: number | null) => onChange({ [c.field]: v }), label: label(c.field), className: done };
        return c.signed ? (
          <SignedInput key={c.field} {...props} planned={planned} defaultNegative={defaultNegative} />
        ) : (
          <NumberInput key={c.field} {...props} decimal={c.decimal} placeholder={placeholder} />
        );
      })}

      {showRpe && (
        <NumberInput value={set.rpe} onChange={(rpe) => onChange({ rpe })} decimal placeholder="–" label={`Set ${index} RPE`} className={`rpe ${done}`} />
      )}

      <button className={`check-btn ${done}`} onClick={onToggle} aria-label={set.done ? `Undo set ${index}` : `Mark set ${index} done`}>
        <Icon name="check" size={20} />
      </button>
      {cheer ? (
        record ? (
          // Not a <button>: the friend's page sits in a disabled fieldset,
          // which would disable it too.
          <span
            role="button"
            tabIndex={0}
            className={cheer.done ? 'cheer-set done' : 'cheer-set'}
            aria-label={cheer.done ? `Cheered set ${index}` : `Cheer set ${index}, a record`}
            onClick={cheer.go}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                cheer.go();
              }
            }}
          >
            🎉
          </span>
        ) : (
          <span />
        )
      ) : (
        <button className="icon-btn subtle small" onClick={onRemove} aria-label={`Delete set ${index}`}>
          <Icon name="close" size={16} />
        </button>
      )}
    </>
  );
}
