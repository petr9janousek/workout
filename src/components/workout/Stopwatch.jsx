import { useState } from 'react';
import Icon from '../ui/Icon.jsx';
import { useNow } from '../../hooks/useNow.js';
import { useWakeLock } from '../../hooks/useWakeLock.js';
import { formatClock } from '../../model/format.js';

// A big stopwatch, readable from across the room (a plank, a hold, a run
// between sets): opens from the workout clock and keeps the screen on.
// It keeps running while closed and on other tabs, for this workout (not
// after a reload). Tap the numbers or Start/Pause.
//   const [watch, setWatch] = useWatch(workout.id);
//   watch: { from: when it was started (ms) or null when paused, before: ms counted before that }
const NEW_WATCH = { from: null, before: 0 };
let kept = { id: null, watch: NEW_WATCH };

export function useWatch(workoutId) {
  const [watch, setWatch] = useState(() => (kept.id === workoutId ? kept.watch : NEW_WATCH));
  const change = (w) => {
    kept = { id: workoutId, watch: w };
    setWatch(w);
  };
  return [watch, change];
}

export default function Stopwatch({ watch, onChange, startedAt, onClose }) {
  const now = useNow(200);
  useWakeLock(true);
  const running = watch.from !== null;
  const ms = watch.before + (running ? now - watch.from : 0);
  const toggle = () => onChange(running ? { from: null, before: ms } : { from: Date.now(), before: watch.before });

  return (
    <div className="sheet stopwatch" role="dialog" aria-label="Stopwatch">
      <div className="stopwatch-top">
        <span className="muted">Workout {formatClock(now - Date.parse(startedAt))}</span>
        <button className="icon-btn" onClick={onClose} aria-label="Close">
          <Icon name="close" />
        </button>
      </div>
      <button className={running ? 'stopwatch-time running' : 'stopwatch-time'} onClick={toggle} aria-label={running ? 'Pause' : 'Start'}>
        {formatClock(ms)}
      </button>
      <div className="stopwatch-actions">
        <button className="btn btn-big" onClick={() => onChange(NEW_WATCH)} disabled={!ms}>
          Reset
        </button>
        <button className="btn btn-big btn-primary" onClick={toggle}>
          {running ? 'Pause' : ms ? 'Go on' : 'Start'}
        </button>
      </div>
    </div>
  );
}
