import { useState } from 'react';
import BodyFigure from './BodyFigure.tsx';
import { MUSCLES, muscleLabel, level, SCALES } from '../../model/muscles.ts';
import { formatSets } from '../../model/format.ts';
import type { ReactNode } from 'react';
import type { MuscleId, Muscles, Settings } from '../../model/types.ts';

// The muscle map: each muscle coloured by how many sets it got.
// sets: { chest: 3, triceps: 1.5, … }
// scale: 'workout' (one session) or 'week' (last 7 days)
// compact: just the small picture, no tapping, legend or list (for previews)
// onSelect(muscleId | null): called when a muscle is tapped (or tapped off)
// children: shown under the readout (e.g. ideas for the tapped muscle)
// body: whose drawing ('male' / 'female'; default: Settings → About you)
export default function BodyMap({
  sets,
  scale = 'workout',
  compact = false,
  onSelect,
  body,
  children,
}: {
  sets: Muscles;
  scale?: keyof typeof SCALES;
  compact?: boolean;
  onSelect?: (muscle: MuscleId | null) => void;
  body?: Settings['body'];
  children?: ReactNode;
}) {
  const [selected, setSelected] = useState<MuscleId | null>(null);
  const steps = SCALES[scale];
  const trained = MUSCLES.filter((m) => sets[m.id] > 0).sort((a, b) => sets[b.id] - sets[a.id]);
  const label = trained.length ? `Muscles worked: ${trained.map((m) => `${m.label} ${formatSets(sets[m.id])} sets`).join(', ')}` : 'No muscles worked yet';
  const levelOf = (muscle: MuscleId) => level(sets[muscle], scale);

  if (compact) {
    return (
      <div className="body-map compact">
        <BodyFigure levelOf={levelOf} captions={false} label={label} body={body} />
      </div>
    );
  }

  return (
    <div className="body-map">
      <BodyFigure
        levelOf={levelOf}
        selected={selected}
        body={body}
        onTap={(m) => {
          const next = selected === m ? null : m;
          setSelected(next);
          onSelect?.(next);
        }}
        label={label}
      />

      <p className="body-readout">
        {selected ? (
          <>
            <strong>{muscleLabel(selected)}</strong>: {formatSets(sets[selected] || 0)} sets
            {scale === 'week' && ' this week'}
          </>
        ) : (
          <span className="muted small">Tap a muscle to see its sets</span>
        )}
      </p>
      {children}

      <div className="heat-legend" aria-hidden="true">
        <span className="muted">Sets:</span>
        {steps.map((n, i) => (
          <span key={n} className="heat-key">
            <span className={`heat-swatch heat-${i + 1}`} />
            {i === 0 ? `under ${steps[1]}` : `${n}+`}
          </span>
        ))}
      </div>

      {trained.length > 0 && (
        <ul className="muscle-counts">
          {trained.map((m) => (
            <li key={m.id}>
              <span>{m.label}</span>
              <span>{formatSets(sets[m.id])}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
