import { useEffect, useRef, useState } from 'react';
import { HintButton } from '../ui/CardTitle.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { useNow } from '../../hooks/useNow.ts';
import { useKeyboardHeight } from '../../hooks/useKeyboardHeight.ts';
import { restTarget } from '../../model/settings.ts';
import { formatClock } from '../../model/format.ts';
import { partnerColor } from '../../model/partner.ts';
import { supersetNext } from '../../model/supersets.ts';
import { exerciseName } from '../../model/exercises.ts';
import Icon from '../ui/Icon.tsx';
import type { Workout } from '../../model/types.ts';

// After a ticked set: a small card above the tab bar with the rest left,
// on every screen while the workout runs (it lives in App.tsx). It drains;
// when it's empty the card says "Ready" and fades away. Tap it to hide it;
// −30 s / +30 s change only this rest.
// The rest is timed from your most recently ticked set (not a training
// partner's), against the rest for that exercise (big lifts rest longer, see
// restTarget in settings.ts). While the keyboard is open, the card sits just
// above it, so it stays in view while you type.
// Taking turns with a training partner (workout.turn, see partner.ts): the
// card says whose turn it is ("Diana's turn", "Your turn") instead of a rest.
// In a superset (supersets.ts), after the first of the two there's no rest:
// the card says which one is now for a few seconds, then goes away.
const READY_MS = 3000; // how long "Ready" stays before it fades away
const NOW_MS = 5000; // how long "Now: …" stays in a superset

export default function RestTimer({ workout }: { workout: Workout }) {
  const { settings, exercisesById } = useData();
  const now = useNow();
  const [hiddenFor, setHiddenFor] = useState<number | null>(null);
  const [hint, setHint] = useState(false);
  const [extra, setExtra] = useState({ for: 0, ms: 0 }); // ±30 s, for one rest only

  const keyboard = useKeyboardHeight();
  const startedAt = Math.max(0, ...workout.entries.flatMap((e) => e.sets).map((s) => (s.done && s.doneAt ? Date.parse(s.doneAt) : 0)));
  const entry = workout.entries.find((e) => e.sets.some((s) => s.done && s.doneAt && Date.parse(s.doneAt) === startedAt));
  const exercise = entry && exercisesById.get(entry.exerciseId);
  const extraMs = extra.for === startedAt ? extra.ms : 0;
  const goal = Math.max(15000, restTarget(settings, exercise) * 1000 + extraMs);
  const rest = now - startedAt;
  const over = rest - goal;
  const onAdjust = (ms: number) => setExtra({ for: startedAt, ms: extraMs + ms });
  const nextUp = entry && supersetNext(workout.entries, workout.entries.indexOf(entry)); // in a superset, no rest yet

  // A short buzz when the rest is over (Android; iPhones don't allow it).
  // Only right when it happens, not when reopening the workout later.
  const buzzedFor = useRef(0);
  useEffect(() => {
    if (startedAt && !nextUp && over >= 0 && over < 5000 && buzzedFor.current !== startedAt) {
      buzzedFor.current = startedAt;
      navigator.vibrate?.(200);
    }
  }, [startedAt, over, nextUp]);

  // Taking turns: whose turn it is instead of a rest (their set is your rest).
  const turn = workout.turn;
  const partners = workout.partners || [];
  const turnIndex = turn ? partners.findIndex((p) => p.id === turn.person) : -1;
  if (turn && (turn.person === 'me' || turnIndex >= 0)) {
    const mine = turn.person === 'me';
    const name = mine ? settings.name || 'You' : partners[turnIndex].name;
    return (
      <div className="rest-timer turn" role="status" style={{ '--person': mine ? 'var(--accent)' : partnerColor(turnIndex), ...(keyboard ? { bottom: keyboard + 8 } : {}) }}>
        {hint && (
          <p className="hint-text rest-hint">
            Doing the same workout, you take turns: when you tick a set, it's their turn on that exercise and the screen
            switches to their page; when they tick theirs, it's yours again. Their set is your rest.
          </p>
        )}
        <div className="rest-row">
          <span className="rest-main">
            <span className="turn-mark" aria-hidden="true">{name.charAt(0).toUpperCase()}</span>
            <span className="rest-text">
              <strong>{mine ? 'Your turn' : `${name}'s turn`}</strong>
              <span>{turn.label}</span>
            </span>
          </span>
          <HintButton open={hint} onToggle={() => setHint(!hint)} about="taking turns" />
        </div>
      </div>
    );
  }

  if (nextUp) {
    if (rest > NOW_MS || hiddenFor === startedAt) return null;
    return (
      <div className="rest-timer superset-now" role="status" style={keyboard ? { bottom: keyboard + 8 } : {}}>
        <button className="rest-main" onClick={() => setHiddenFor(startedAt)} aria-label="Hide">
          <span className="superset-mark" aria-hidden="true"><Icon name="link" size={20} /></span>
          <span className="rest-text">
            <strong>Now: {exerciseName(exercisesById.get(nextUp.exerciseId))}</strong>
            <span>Superset · rest after it</span>
          </span>
        </button>
      </div>
    );
  }

  if (!startedAt || hiddenFor === startedAt || over > READY_MS) return null;
  const ready = over >= 0;
  const left = ready ? 0 : Math.max(0, 1 - rest / goal);

  return (
    <div className={ready ? 'rest-timer ready' : 'rest-timer'} role="timer" style={{ '--left': `${(left * 100).toFixed(1)}%`, ...(keyboard ? { bottom: keyboard + 8 } : {}) }}>
      {hint && (
        <p className="hint-text rest-hint">
          Resting at least a minute helps muscles grow; past about 90 s the extra gain is small, but big lifts like squats
          or rows give more reps in the next set after about 2 minutes. Waiting a bit longer never hurts. The usual rest
          is in Settings; −30 s / +30 s change only this rest.
        </p>
      )}
      <div className="rest-row">
        <button className="rest-main" onClick={() => setHiddenFor(startedAt)} aria-label="Hide the rest timer">
          <Ring left={ready ? 1 : left} ready={ready} />
          <span className="rest-text">
            <strong>{ready ? 'Ready' : formatClock(goal - rest)}</strong>
            <span>{ready ? 'next set when you are' : `rest · ${formatClock(goal)}`}</span>
          </span>
        </button>
        <HintButton open={hint} onToggle={() => setHint(!hint)} about="rest" />
        {!ready && (
          <span className="rest-adjust">
            <button className="chip" onClick={() => onAdjust(-30000)} aria-label="30 seconds less rest">−30 s</button>
            <button className="chip" onClick={() => onAdjust(30000)} aria-label="30 seconds more rest">+30 s</button>
          </span>
        )}
      </div>
    </div>
  );
}

// The rest left as a ring (orange, draining); a green ring with a ✓ when ready.
function Ring({ left, ready }: { left: number; ready: boolean }) {
  const r = 16;
  const full = 2 * Math.PI * r;
  return (
    <svg className="rest-ring" width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r={r} className="rest-ring-track" />
      <circle cx="20" cy="20" r={r} className="rest-ring-left" strokeDasharray={`${full * Math.max(0, left)} ${full}`} transform="rotate(-90 20 20)" />
      {ready && <path d="M13 20.5l5 5 9-10" className="rest-ring-check" />}
    </svg>
  );
}
