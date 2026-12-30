import { useRef } from 'react';
import BodyMap from '../../components/charts/BodyMap.tsx';
import Icon from '../../components/ui/Icon.tsx';
import TogetherStart from './TogetherActions.tsx';
import { useData } from '../../data/DataProvider.tsx';
import { useRemembered } from '../../hooks/useRemembered.ts';
import { openTab } from '../../hooks/useRoute.ts';
import { lastPlanWorkout, dayMuscleSets, totalSets, sessionMinutes, dayToDo } from '../../model/plans.ts';
import { restTarget } from '../../model/settings.ts';
import { stretchesFor, minutesFor } from '../../model/warmup.ts';
import { exerciseName } from '../../model/exercises.ts';
import { keepLastWord, shortWhen, plural, count } from '../../model/format.ts';
import type { ReactNode, TouchEvent } from 'react';
import type { Plan, PlanDay, PlanItem, Settings } from '../../model/types.ts';

// The plan's day on Home, top to bottom: the plan's name with "Next up" when
// the day shown is the next one, and Change plan; the day's name between
// arrows to the other days (a swipe works too) and a dot per day; the muscles
// it trains next to four small tiles (exercises, sets, minutes, when you last
// trained the plan); "All exercises" (folds open); the warm-up / healthy
// extras / stretching ticks; Start.
//   index: the day shown; next: the plan's next day; onPick(i): show day i
type Days = { plan: Plan; index: number; next: number; onPick: (index: number) => void };

export default function PlanCard({ plan, index, next, onPick }: Days) {
  const { workouts, exercisesById, settings, actions } = useData();
  const day = plan.days[index];
  const todo = dayToDo(day, settings); // without the extras when they're unticked
  const planned = day.items.length > 0;
  const last = lastPlanWorkout(plan, workouts);

  // Stretching's minutes, for the muscles of the day's own exercises.
  const load = dayMuscleSets({ ...day, items: day.items.filter((i) => !i.extra) }, exercisesById);
  const stretch = settings.stretching;
  const stretchMinutes = stretch === 'off' ? 0 : minutesFor(stretchesFor(load, stretch), stretch);
  const minutes = sessionMinutes(todo.items, restTarget(settings), { warmUp: settings.warmUp, moreMinutes: stretchMinutes });

  return (
    <section className="card plan-hero">
      <div className="plan-hero-top">
        <button className="plan-hero-plan" onClick={() => openTab('plans', plan.id)}>
          {plan.name}
        </button>
        {index === next && <span className="badge">Next up</span>}
        <button className="btn-text small-link" onClick={() => openTab('plans')}>Change plan</button>
      </div>

      <DayStepper plan={plan} index={index} next={next} onPick={onPick} />

      {planned ? (
        <>
          <div className="plan-hero-body">
            <div className="plan-hero-map">
              <BodyMap sets={dayMuscleSets(todo, exercisesById)} compact />
            </div>
            <div className="plan-hero-tiles">
              <Tile value={todo.items.length} label={plural(todo.items.length, 'exercise')} />
              <Tile value={totalSets(todo)} label={plural(totalSets(todo), 'set')} />
              <Tile value={`~${minutes}`} label="min" />
              <Tile value={last ? shortWhen(last.startedAt) : '–'} label="last time" />
            </div>
          </div>
          <div className="plan-hero-more">
            <DayList items={todo.items} />
            <DayOptions day={day} />
          </div>
          <button className="btn btn-primary btn-big" onClick={() => actions.startPlanDay(plan, day)}>
            Start {day.name}
          </button>
          <TogetherStart plan={plan} day={day} />
        </>
      ) : (
        <>
          <p className="muted small plan-hero-empty">No exercises planned for this day yet.</p>
          <button className="btn btn-primary btn-big" onClick={() => openTab('plans', plan.id, day.id)}>
            Plan {day.name}
          </button>
        </>
      )}
    </section>
  );
}

const Tile = ({ value, label }: { value: ReactNode; label: string }) => (
  <div className="plan-hero-tile">
    <strong>{value}</strong>
    <span>{label}</span>
  </div>
);

// The day's name with arrows on either side that go round the plan's days,
// and a dot per day under it (the next day's dot is a dimmer orange while
// another day is shown). A sideways swipe on the name works like the arrows.
function DayStepper({ plan, index, next, onPick }: Days) {
  const n = plan.days.length;
  const day = plan.days[index];
  const touch = useRef<{ x: number; y: number } | null>(null);
  const step = (by: number) => onPick((index + by + n) % n);

  function onTouchEnd(e: TouchEvent) {
    const start = touch.current;
    touch.current = null;
    if (!start || n < 2) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
  }

  return (
    <div className="plan-hero-day">
      <div
        className="plan-hero-stepper"
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={onTouchEnd}
      >
        {n > 1 && (
          <button className="day-arrow" aria-label="Previous day" onClick={() => step(-1)}>
            <Icon name="back" size={20} />
          </button>
        )}
        <h2 className="day-title">{keepLastWord(day.name)}</h2>
        {n > 1 && (
          <button className="day-arrow" aria-label="Next day" onClick={() => step(1)}>
            <Icon name="chevron" size={20} />
          </button>
        )}
      </div>
      {n > 1 && (
        <div className="day-dots" aria-hidden="true">
          {plan.days.map((d, i) => (
            <span key={d.id} className={i === index ? 'on' : i === next ? 'next' : undefined} />
          ))}
        </div>
      )}
    </div>
  );
}

// "All exercises · 6", folded away by default (remembered on this phone).
function DayList({ items }: { items: PlanItem[] }) {
  const { exercisesById } = useData();
  const [open, setOpen] = useRemembered('home.plan.exercises.open', false);
  return (
    <>
      <button className="plan-hero-all" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>
          All exercises <span className="count">· {items.length}</span>
        </span>
        <span className={open ? 'chevron down open' : 'chevron down'}>
          <Icon name="down" size={16} />
        </span>
      </button>
      {open && (
        <ol className="plan-hero-list">
          {items.map((item, i) => (
            <li key={i}>
              <span>{exerciseName(exercisesById.get(item.exerciseId))}</span>
              <span className="muted">
                {item.extra && <span className="extra-tag">extra</span>}
                {count(item.sets, 'set')}
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

// The ticks for what goes with the workout. They're the app's own settings,
// so they're remembered and the same as in Settings: the warm-up checklist
// (warmUp), the day's healthy extras (healthyExtras; only on a day that has
// them) and stretching at the end (stretching: ticking turns on the size
// used last, Quick at first).
function DayOptions({ day }: { day: PlanDay }) {
  const { settings, actions } = useData();
  const [stretchSize, setStretchSize] = useRemembered<Settings['stretching']>('home.stretch.size', 'quick');
  const stretching = settings.stretching !== 'off';

  function toggleStretch() {
    if (stretching) {
      setStretchSize(settings.stretching);
      actions.setSetting('stretching', 'off');
    } else {
      actions.setSetting('stretching', stretchSize);
    }
  }

  return (
    <div className="plan-hero-options">
      <CheckOption label="Warm-up" on={settings.warmUp} onToggle={() => actions.setSetting('warmUp', !settings.warmUp)} />
      {day.items.some((i) => i.extra) && (
        <CheckOption label="Healthy extras" on={settings.healthyExtras} onToggle={() => actions.setSetting('healthyExtras', !settings.healthyExtras)} />
      )}
      <CheckOption label="Stretch" on={stretching} onToggle={toggleStretch} />
    </div>
  );
}

const CheckOption = ({ label, on, onToggle }: { label: string; on: boolean; onToggle: () => void }) => (
  <button className="check-option" role="checkbox" aria-checked={on} onClick={onToggle}>
    <span className="check-box">{on && <Icon name="check" size={12} />}</span>
    {label}
  </button>
);

