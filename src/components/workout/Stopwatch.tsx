import Icon from '../ui/Icon.tsx';
import { useNow } from '../../hooks/useNow.ts';
import { useWakeLock } from '../../hooks/useWakeLock.ts';
import { formatClock } from '../../model/format.ts';

// A big stopwatch, readable from across the room (a plank, a hold, a run
// between sets): opens from the workout clock and keeps the screen on.
// Tap the numbers or Start/Pause. The workout keeps `watch` (useSessionState),
// so it runs on while closed and on other tabs.
//   watch: { from: when it was started (ms) or null when paused, before: ms counted before that }
export interface Watch {
  from: number | null;
  before: number;
}
export const NEW_WATCH: Watch = { from: null, before: 0 };

export default function Stopwatch({
  watch,
  onChange,
  startedAt,
  onClose,
}: {
  watch: Watch;
  onChange: (watch: Watch) => void;
  startedAt: string;
  onClose: () => void;
}) {
  const now = useNow(200);
  useWakeLock(true);
  const running = watch.from !== null;
  const ms = watch.before + (running ? now - watch.from! : 0);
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
